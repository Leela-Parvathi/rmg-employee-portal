import { Router, Request, Response, NextFunction } from 'express';
import { AllocationStatus, AvailabilityStatus, Prisma } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { authenticate } from '../middleware/authenticate';
import { requireAdminRmg } from '../middleware/authorize';
import {
  allocationCreateSchema,
  allocationReleaseSchema,
  allocationUpdateSchema,
} from '../validators/schemas';
import { resolveEffectiveAvailabilityStatus } from '../utils/availabilityRules';
import { resolveOpening, returnSeat, takeSeat } from '../services/seatService';
import { recordAudit } from '../utils/audit';
import { AppError } from '../middleware/errorHandler';

const router = Router();
router.use(authenticate, requireAdminRmg);

async function syncEmployeeAvailability(
  tx: Prisma.TransactionClient,
  employeeId: string,
  actorUserId: string
) {
  const activeAllocs = await tx.projectAllocation.findMany({
    where: { employeeId, status: AllocationStatus.ACTIVE },
    orderBy: { expectedEndDate: 'asc' },
  });

  const hasActive = activeAllocs.length > 0;
  const existingAvail = await tx.employeeAvailability.findUnique({ where: { employeeId } });

  const newStatus = resolveEffectiveAvailabilityStatus(existingAvail?.status, hasActive);
  const nextReleaseDate = hasActive ? activeAllocs[0].expectedEndDate : null;
  const benchStartDate =
    newStatus === AvailabilityStatus.AVAILABLE
      ? existingAvail?.benchStartDate ?? new Date()
      : null;

  await tx.employeeAvailability.upsert({
    where: { employeeId },
    create: {
      employeeId,
      status: newStatus,
      totalAllocationPct: hasActive ? 100 : 0,
      expectedReleaseDate: nextReleaseDate,
      benchStartDate,
      updatedById: actorUserId,
    },
    update: {
      status: newStatus,
      totalAllocationPct: hasActive ? 100 : 0,
      expectedReleaseDate: nextReleaseDate,
      benchStartDate,
      updatedById: actorUserId,
    },
  });
}

// List all allocations
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const status = req.query.status as AllocationStatus | undefined;
    const allocations = await prisma.projectAllocation.findMany({
      where: status ? { status } : undefined,
      orderBy: [{ status: 'asc' }, { expectedEndDate: 'asc' }],
      include: {
        employee: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            designation: true,
            department: true,
            workCategory: true,
          },
        },
      },
    });
    res.json({ allocations });
  } catch (err) {
    next(err);
  }
});

// Create allocation (assigns new project & manager, marks employee ALLOCATED)
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = allocationCreateSchema.parse(req.body);

    const emp = await prisma.employee.findUnique({ where: { id: data.employeeId } });
    if (!emp) {
      throw new AppError(404, 'Employee not found');
    }

    const start = data.startDate ? new Date(data.startDate) : new Date();
    const expectedEnd = data.expectedEndDate
      ? new Date(data.expectedEndDate)
      : new Date(start.getTime() + 365 * 24 * 60 * 60 * 1000);

    const created = await prisma.$transaction(async (tx) => {
      const opening = await resolveOpening(tx, data.projectOpeningId, data.projectName);
      if (opening) {
        // Taking the seat first locks the project row, so a double click can't assign twice
        await takeSeat(tx, opening);
        const already = await tx.projectAllocation.findFirst({
          where: {
            employeeId: data.employeeId,
            projectName: data.projectName,
            status: AllocationStatus.ACTIVE,
          },
        });
        if (already) {
          throw new AppError(409, `${emp.fullName} is already assigned to ${data.projectName}`);
        }
      }

      const allocation = await tx.projectAllocation.create({
        data: {
          projectOpeningId: opening?.id ?? null,
          employeeId: data.employeeId,
          projectName: data.projectName,
          clientName: data.clientName ?? null,
          role: data.role,
          allocationPct: data.allocationPct ?? 100,
          startDate: start,
          expectedEndDate: expectedEnd,
          reportingManager: data.reportingManager ?? null,
          notes: data.notes ?? null,
          status: AllocationStatus.ACTIVE,
          createdById: req.user!.id,
        },
      });

      await tx.employee.update({
        where: { id: data.employeeId },
        data: {
          currentProjectName: data.projectName,
          currentManagerName: data.reportingManager ?? null,
        },
      });

      await syncEmployeeAvailability(tx, data.employeeId, req.user!.id);

      await recordAudit(
        {
          actorUserId: req.user!.id,
          action: 'CREATE_ALLOCATION',
          entityType: 'ProjectAllocation',
          entityId: allocation.id,
          newValue: {
            employeeId: allocation.employeeId,
            projectName: allocation.projectName,
            reportingManager: allocation.reportingManager,
          },
        },
        tx
      );

      return allocation;
    });

    res.status(201).json({ allocation: created });
  } catch (err) {
    next(err);
  }
});

// Update allocation
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = allocationUpdateSchema.parse(req.body);
    const existing = await prisma.projectAllocation.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!existing) throw new AppError(404, 'Allocation not found');

    const updated = await prisma.$transaction(async (tx) => {
      const allocation = await tx.projectAllocation.update({
        where: { id: existing.id },
        data: {
          ...data,
          ...(data.expectedEndDate ? { expectedEndDate: new Date(data.expectedEndDate) } : {}),
        },
      });

      if (allocation.status === AllocationStatus.ACTIVE) {
        await tx.employee.update({
          where: { id: existing.employeeId },
          data: {
            currentProjectName: allocation.projectName,
            currentManagerName: allocation.reportingManager,
          },
        });
      }

      await syncEmployeeAvailability(tx, existing.employeeId, req.user!.id);
      return allocation;
    });

    res.json({ allocation: updated });
  } catch (err) {
    next(err);
  }
});

// Release employee from project allocation (moves project/manager to previousProjectName/previousManagerName)
router.post('/:id/release', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = allocationReleaseSchema.parse(req.body || {});
    const existing = await prisma.projectAllocation.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!existing) throw new AppError(404, 'Allocation not found');
    if (existing.status !== AllocationStatus.ACTIVE) {
      throw new AppError(400, 'Allocation is already completed or cancelled');
    }

    const released = await prisma.$transaction(async (tx) => {
      const claimed = await tx.projectAllocation.updateMany({
        where: { id: existing.id, status: AllocationStatus.ACTIVE },
        data: { status: AllocationStatus.COMPLETED },
      });
      if (claimed.count === 0) {
        throw new AppError(400, 'Allocation is already completed or cancelled');
      }
      if (existing.projectOpeningId) await returnSeat(tx, existing.projectOpeningId);

      const allocation = await tx.projectAllocation.update({
        where: { id: existing.id },
        data: {
          status: AllocationStatus.COMPLETED,
          actualEndDate: data.actualEndDate ? new Date(data.actualEndDate) : new Date(),
          notes: data.notes !== undefined ? data.notes : existing.notes,
        },
      });

      await tx.employee.update({
        where: { id: existing.employeeId },
        data: {
          previousProjectName: existing.projectName,
          previousManagerName: existing.reportingManager,
          currentProjectName: null,
          currentManagerName: null,
        },
      });

      await syncEmployeeAvailability(tx, existing.employeeId, req.user!.id);

      await recordAudit(
        {
          actorUserId: req.user!.id,
          action: 'RELEASE_ALLOCATION',
          entityType: 'ProjectAllocation',
          entityId: allocation.id,
          previousValue: { status: existing.status },
          newValue: { status: allocation.status, actualEndDate: allocation.actualEndDate },
        },
        tx
      );

      return allocation;
    });

    res.json({ allocation: released });
  } catch (err) {
    next(err);
  }
});

export default router;
