import { Router, Request, Response, NextFunction } from 'express';
import { AllocationStatus, AvailabilityStatus, InterviewResult, InterviewStatus, UserType } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { authenticate } from '../middleware/authenticate';
import { requireAdminRmg } from '../middleware/authorize';
import { interviewCreateSchema, interviewUpdateSchema } from '../validators/schemas';
import { resolveStatusAfterInterview } from '../utils/availabilityRules';
import { resolveOpening, takeSeat } from '../services/seatService';
import {
  sendInterviewResultEmail,
  sendInterviewScheduledEmail,
} from '../services/emailService';
import { recordAudit } from '../utils/audit';
import { AppError } from '../middleware/errorHandler';

const router = Router();
router.use(authenticate);

// List interviews: ADMIN_RMG sees all; EMPLOYEE sees only their own shared interviews (never internalFeedback)
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (req.user!.userType === UserType.ADMIN_RMG) {
      const interviews = await prisma.interview.findMany({
        orderBy: [{ interviewDate: 'desc' }, { createdAt: 'desc' }],
        include: {
          projectOpening: { select: { id: true, leadName: true, roleTitle: true } },
          employee: {
            select: {
              id: true,
              employeeCode: true,
              fullName: true,
              designation: true,
              allocations: {
                select: { projectName: true, reportingManager: true },
                orderBy: { createdAt: 'desc' },
              },
            },
          },
        },
      });
      const enriched = interviews.map((i) => {
        const matchedAlloc = i.employee?.allocations?.find(
          (a) => a.projectName === i.projectOrOpportunity && a.reportingManager
        );
        return {
          ...i,
          reportingManager: matchedAlloc?.reportingManager ?? null,
        };
      });
      res.json({ interviews: enriched });
      return;
    }

    if (!req.user!.employeeId) {
      res.json({ interviews: [] });
      return;
    }

    const interviews = await prisma.interview.findMany({
      where: {
        employeeId: req.user!.employeeId,
        isStatusShared: true,
      },
      orderBy: [{ interviewDate: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        clientName: true,
        projectOrOpportunity: true,
        projectOpening: { select: { roleTitle: true } },
        interviewDate: true,
        roundName: true,
        status: true,
        result: true,
        sharedFeedback: true,
        createdAt: true,
      },
    });
    res.json({ interviews });
  } catch (err) {
    next(err);
  }
});

// Create interview (ADMIN_RMG only)
router.post('/', requireAdminRmg, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = interviewCreateSchema.parse(req.body);
    const emp = await prisma.employee.findUnique({ where: { id: data.employeeId } });
    if (!emp) throw new AppError(404, 'Employee not found');

    let scheduledRoleTitle: string | null = null;
    const interview = await prisma.$transaction(async (tx) => {
      const opening = await resolveOpening(tx, data.projectOpeningId, data.projectOrOpportunity);
      scheduledRoleTitle = opening?.roleTitle ?? null;
      const created = await tx.interview.create({
        data: {
          projectOpeningId: opening?.id ?? null,
          employeeId: data.employeeId,
          clientName: data.clientName,
          projectOrOpportunity: data.projectOrOpportunity,
          interviewDate: data.interviewDate ? new Date(data.interviewDate) : null,
          roundName: data.roundName,
          status: data.status,
          result: data.result,
          internalFeedback: data.internalFeedback ?? null,
          sharedFeedback: data.sharedFeedback ?? null,
          isStatusShared: data.isStatusShared,
          createdById: req.user!.id,
          updatedById: req.user!.id,
        },
      });

      // Automatically move employee to IN_INTERVIEW when an interview is scheduled
      const existingAvail = await tx.employeeAvailability.findUnique({
        where: { employeeId: data.employeeId },
      });
      await tx.employeeAvailability.upsert({
        where: { employeeId: data.employeeId },
        create: {
          employeeId: data.employeeId,
          status: AvailabilityStatus.IN_INTERVIEW,
          totalAllocationPct: 0,
          benchStartDate: null,
          updatedById: req.user!.id,
        },
        update: {
          status: AvailabilityStatus.IN_INTERVIEW,
          previousStatus:
            existingAvail?.status && existingAvail.status !== AvailabilityStatus.IN_INTERVIEW
              ? existingAvail.status
              : existingAvail?.previousStatus ?? null,
          benchStartDate: null,
          updatedById: req.user!.id,
        },
      });

      await recordAudit(
        {
          actorUserId: req.user!.id,
          action: 'CREATE_INTERVIEW',
          entityType: 'Interview',
          entityId: created.id,
          newValue: {
            employeeId: created.employeeId,
            clientName: created.clientName,
            roundName: created.roundName,
            status: created.status,
            result: created.result,
          },
        },
        tx
      );

      return created;
    });

    sendInterviewScheduledEmail({
      to: emp.email,
      name: emp.fullName,
      projectName: interview.projectOrOpportunity,
      roleTitle: scheduledRoleTitle,
      interviewDate: interview.interviewDate,
      requirements: interview.sharedFeedback,
    }).catch((mailErr) => {
      console.error(
        'Interview scheduled email failed:',
        mailErr instanceof Error ? mailErr.message : mailErr
      );
    });

    res.status(201).json({ interview });
  } catch (err) {
    next(err);
  }
});

// Update interview (ADMIN_RMG only) — when marked SELECTED, automatically creates an Active Project Allocation
router.put('/:id', requireAdminRmg, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { reportingManager, ...data } = interviewUpdateSchema.parse(req.body);
    const existing = await prisma.interview.findUnique({
      where: { id: String(req.params.id) },
      include: { employee: true },
    });
    if (!existing) throw new AppError(404, 'Interview not found');

    if (data.result && data.result !== existing.result) {
      if (existing.result !== InterviewResult.PENDING) {
        throw new AppError(400, 'A result has already been recorded for this interview');
      }
      if (existing.interviewDate && existing.interviewDate > new Date()) {
        throw new AppError(400, 'The result can only be given after the interview time');
      }
    }

    let finalManagerName: string | null = reportingManager || null;
    let resultRoleTitle: string | null = null;
    const interview = await prisma.$transaction(async (tx) => {
      if (data.result && data.result !== existing.result) {
        // Claim the interview so a double click can't record two results
        const claimed = await tx.interview.updateMany({
          where: { id: existing.id, result: InterviewResult.PENDING },
          data: { result: data.result },
        });
        if (claimed.count === 0) {
          throw new AppError(400, 'A result has already been recorded for this interview');
        }
      }

      const projectChanged =
        data.projectOpeningId !== undefined || data.projectOrOpportunity !== undefined;
      const opening = await resolveOpening(
        tx,
        projectChanged ? data.projectOpeningId : existing.projectOpeningId,
        data.projectOrOpportunity ?? existing.projectOrOpportunity
      );
      resultRoleTitle = opening?.roleTitle ?? null;

      const updated = await tx.interview.update({
        where: { id: existing.id },
        data: {
          ...data,
          projectOpeningId: opening?.id ?? null,
          ...(data.result === InterviewResult.SELECTED || data.result === InterviewResult.REJECTED
            ? { status: InterviewStatus.COMPLETED }
            : {}),
          ...(data.interviewDate !== undefined
            ? { interviewDate: data.interviewDate ? new Date(data.interviewDate) : null }
            : {}),
          updatedById: req.user!.id,
        },
      });

      // Automatically move SELECTED candidate into Active Project Allocations
      if (
        data.result === InterviewResult.SELECTED &&
        existing.result !== InterviewResult.SELECTED
      ) {
        const now = new Date();
        const oneYearLater = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

        const manager = reportingManager || opening?.leadName || null;
        finalManagerName = manager;

        const existingAlloc = await tx.projectAllocation.findFirst({
          where: {
            employeeId: existing.employeeId,
            projectName: updated.projectOrOpportunity,
            status: AllocationStatus.ACTIVE,
          },
        });

        if (!existingAlloc) {
          if (opening) await takeSeat(tx, opening);
          await tx.projectAllocation.create({
            data: {
              projectOpeningId: opening?.id ?? null,
              employeeId: existing.employeeId,
              projectName: updated.projectOrOpportunity,
              clientName: updated.clientName,
              reportingManager: manager,
              role: existing.employee.designation || 'Team Member',
              allocationPct: 100,
              startDate: now,
              expectedEndDate: oneYearLater,
              status: AllocationStatus.ACTIVE,
              createdById: req.user!.id,
            },
          });
        } else if (reportingManager) {
          await tx.projectAllocation.update({
            where: { id: existingAlloc.id },
            data: { reportingManager },
          });
        }

        await tx.employee.update({
          where: { id: existing.employeeId },
          data: {
            currentProjectName: updated.projectOrOpportunity,
            // Don't carry the old project's manager over to the new project
            currentManagerName: reportingManager || existingAlloc?.reportingManager || manager,
          },
        });

        await tx.employeeAvailability.upsert({
          where: { employeeId: existing.employeeId },
          create: {
            employeeId: existing.employeeId,
            status: AvailabilityStatus.ALLOCATED,
            totalAllocationPct: 100,
            benchStartDate: null,
            updatedById: req.user!.id,
          },
          update: {
            status: AvailabilityStatus.ALLOCATED,
            totalAllocationPct: 100,
            benchStartDate: null,
            previousStatus: null,
            updatedById: req.user!.id,
          },
        });
      }

      // A rejected employee leaves IN_INTERVIEW unless another interview is still pending
      if (
        data.result === InterviewResult.REJECTED &&
        existing.result !== InterviewResult.REJECTED
      ) {
        const [availability, otherPending, activeAllocations] = await Promise.all([
          tx.employeeAvailability.findUnique({ where: { employeeId: existing.employeeId } }),
          tx.interview.count({
            where: { employeeId: existing.employeeId, result: InterviewResult.PENDING },
          }),
          tx.projectAllocation.count({
            where: { employeeId: existing.employeeId, status: AllocationStatus.ACTIVE },
          }),
        ]);
        if (availability?.status === AvailabilityStatus.IN_INTERVIEW && otherPending === 0) {
          const status = resolveStatusAfterInterview(activeAllocations > 0);
          await tx.employeeAvailability.update({
            where: { employeeId: existing.employeeId },
            data: {
              status,
              previousStatus: null,
              benchStartDate:
                status === AvailabilityStatus.AVAILABLE
                  ? (availability.benchStartDate ?? new Date())
                  : null,
              updatedById: req.user!.id,
            },
          });
        }
      }

      await recordAudit(
        {
          actorUserId: req.user!.id,
          action: 'UPDATE_INTERVIEW',
          entityType: 'Interview',
          entityId: updated.id,
          previousValue: { status: existing.status, result: existing.result },
          newValue: { status: updated.status, result: updated.result },
        },
        tx
      );

      return updated;
    });

    if (
      (data.result === InterviewResult.SELECTED || data.result === InterviewResult.REJECTED) &&
      existing.result !== data.result
    ) {
      sendInterviewResultEmail({
        to: existing.employee.email,
        name: existing.employee.fullName,
        projectName: interview.projectOrOpportunity,
        roleTitle: resultRoleTitle,
        result: data.result,
        managerName: data.result === InterviewResult.SELECTED ? finalManagerName : null,
      }).catch((mailErr) => {
        console.error(
          'Interview result email failed:',
          mailErr instanceof Error ? mailErr.message : mailErr
        );
      });
    }

    res.json({ interview });
  } catch (err) {
    next(err);
  }
});

export default router;
