import { Router, Request, Response, NextFunction } from 'express';
import { AllocationStatus, AvailabilityStatus } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { authenticate } from '../middleware/authenticate';
import { requireAdminRmg } from '../middleware/authorize';
import { availabilityUpdateSchema } from '../validators/schemas';
import {
  deriveStatusFromAllocation,
  resolveStatusAfterInterview,
} from '../utils/availabilityRules';
import { recordAudit } from '../utils/audit';
import { AppError } from '../middleware/errorHandler';

const router = Router();
router.use(authenticate, requireAdminRmg);

// List availability across employees with optional status filter
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = req.query.status as AvailabilityStatus | undefined;
    const records = await prisma.employeeAvailability.findMany({
      where: status ? { status } : undefined,
      orderBy: [{ status: 'asc' }, { expectedReleaseDate: 'asc' }],
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            designation: true,
            department: true,
            workCategory: true,
            totalExperienceYears: true,
            previousProjectName: true,
            previousManagerName: true,
            currentProjectName: true,
            currentManagerName: true,
            skills: { where: { isPrimary: true }, take: 5 },
            allocations: { where: { status: AllocationStatus.ACTIVE } },
          },
        },
        updatedBy: { select: { id: true, email: true } },
      },
    });

    const now = Date.now();
    const enriched = records.map((r) => {
      const benchDays =
        r.status === AvailabilityStatus.AVAILABLE && r.benchStartDate
          ? Math.max(0, Math.floor((now - new Date(r.benchStartDate).getTime()) / 86400000))
          : 0;
      return {
        ...r,
        benchDays,
      };
    });

    res.json({ availability: enriched });
  } catch (err) {
    next(err);
  }
});

// Update employee availability (3 statuses: AVAILABLE, ALLOCATED, IN_INTERVIEW)
router.put('/:employeeId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = availabilityUpdateSchema.parse(req.body);
    const employeeId = String(req.params.employeeId);

    const existing = await prisma.employeeAvailability.findUnique({
      where: { employeeId },
    });
    if (!existing) {
      throw new AppError(404, 'Employee availability record not found');
    }

    const activeCount = await prisma.projectAllocation.count({
      where: { employeeId, status: AllocationStatus.ACTIVE },
    });
    const hasActiveAllocation = activeCount > 0;

    let newStatus = data.status;
    let previousStatus = existing.previousStatus;

    if (data.clearInterview && existing.status === AvailabilityStatus.IN_INTERVIEW) {
      newStatus = resolveStatusAfterInterview(hasActiveAllocation);
      previousStatus = null;
    } else if (data.status === AvailabilityStatus.IN_INTERVIEW) {
      if (existing.status !== AvailabilityStatus.IN_INTERVIEW) {
        previousStatus = existing.status;
      }
      newStatus = AvailabilityStatus.IN_INTERVIEW;
    } else {
      newStatus = deriveStatusFromAllocation(hasActiveAllocation);
      previousStatus = null;
    }

    const benchStartDate =
      newStatus === AvailabilityStatus.AVAILABLE
        ? existing.benchStartDate ?? new Date()
        : null;

    const updated = await prisma.employeeAvailability.update({
      where: { employeeId },
      data: {
        status: newStatus,
        previousStatus,
        benchStartDate,
        availableFromDate:
          data.availableFromDate !== undefined
            ? data.availableFromDate
              ? new Date(data.availableFromDate)
              : null
            : existing.availableFromDate,
        expectedReleaseDate:
          data.expectedReleaseDate !== undefined
            ? data.expectedReleaseDate
              ? new Date(data.expectedReleaseDate)
              : null
            : existing.expectedReleaseDate,
        internalNotes:
          data.internalNotes !== undefined ? data.internalNotes : existing.internalNotes,
        updatedById: req.user!.id,
      },
    });

    await recordAudit({
      actorUserId: req.user!.id,
      action: 'UPDATE_AVAILABILITY',
      entityType: 'EmployeeAvailability',
      entityId: employeeId,
      previousValue: { status: existing.status },
      newValue: { status: updated.status },
    });

    res.json({ availability: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
