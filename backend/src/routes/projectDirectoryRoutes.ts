import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma';
import { authenticate } from '../middleware/authenticate';
import { requireAdminRmg } from '../middleware/authorize';
import { projectOpeningCreateSchema, projectOpeningUpdateSchema } from '../validators/schemas';
import { recordAudit } from '../utils/audit';
import { AppError } from '../middleware/errorHandler';

const router = Router();
router.use(authenticate);

// List all project openings (visible to both ADMIN_RMG and EMPLOYEE)
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const skill = String(req.query.skill || '').trim().toLowerCase();
    const workCategory = String(req.query.workCategory || '').trim();
    const status = String(req.query.status || '').trim();

    const items = await prisma.projectOpening.findMany({
      where: {
        ...(workCategory ? { workCategory } : {}),
        ...(status ? { status } : {}),
      },
      orderBy: [{ status: 'desc' }, { createdAt: 'desc' }],
    });

    const filtered = items.filter((item) => {
      if (search) {
        const hay = [
          item.projectName,
          item.leadName || '',
          item.roleTitle,
          item.description || '',
          ...item.requiredSkills,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      if (skill) {
        const hasSkill = item.requiredSkills.some((s) => s.toLowerCase().includes(skill));
        if (!hasSkill) return false;
      }
      return true;
    });

    res.json({ projects: filtered });
  } catch (err) {
    next(err);
  }
});

// Create a project opening (ADMIN_RMG / leadership only)
router.post('/', requireAdminRmg, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = projectOpeningCreateSchema.parse(req.body);
    const created = await prisma.projectOpening.create({
      data: {
        projectName: data.projectName.trim(),
        leadName: data.leadName?.trim() || null,
        roleTitle: data.roleTitle.trim(),
        workCategory: data.workCategory,
        availableSeats: data.availableSeats,
        requiredSkills: data.requiredSkills.map((s) => s.trim()).filter(Boolean),
        description: data.description?.trim() || null,
        status: data.availableSeats === 0 ? 'FILLED' : data.status,
        createdById: req.user!.id,
      },
    });

    await recordAudit({
      actorUserId: req.user!.id,
      action: 'CREATE_PROJECT_OPENING',
      entityType: 'ProjectOpening',
      entityId: created.id,
      newValue: {
        projectName: created.projectName,
        roleTitle: created.roleTitle,
        availableSeats: created.availableSeats,
      },
    });

    res.status(201).json({ project: created });
  } catch (err) {
    next(err);
  }
});

// Update a project opening (ADMIN_RMG / leadership only)
router.put('/:id', requireAdminRmg, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = projectOpeningUpdateSchema.parse(req.body);
    const existing = await prisma.projectOpening.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!existing) {
      throw new AppError(404, 'Project opening not found');
    }

    // Status follows the seats: none left means FILLED, adding seats to a full project reopens it
    const seats = data.availableSeats ?? existing.availableSeats;
    let status = data.status;
    if (seats === 0) status = 'FILLED';
    else if (existing.availableSeats === 0) status = 'OPEN';

    const updated = await prisma.projectOpening.update({
      where: { id: existing.id },
      data: {
        ...(data.projectName !== undefined ? { projectName: data.projectName.trim() } : {}),
        ...(data.leadName !== undefined ? { leadName: data.leadName?.trim() || null } : {}),
        ...(data.roleTitle !== undefined ? { roleTitle: data.roleTitle.trim() } : {}),
        ...(data.workCategory !== undefined ? { workCategory: data.workCategory } : {}),
        ...(data.availableSeats !== undefined ? { availableSeats: data.availableSeats } : {}),
        ...(data.requiredSkills !== undefined
          ? { requiredSkills: data.requiredSkills.map((s) => s.trim()).filter(Boolean) }
          : {}),
        ...(data.description !== undefined
          ? { description: data.description?.trim() || null }
          : {}),
        ...(status !== undefined ? { status } : {}),
      },
    });

    await recordAudit({
      actorUserId: req.user!.id,
      action: 'UPDATE_PROJECT_OPENING',
      entityType: 'ProjectOpening',
      entityId: updated.id,
      previousValue: {
        availableSeats: existing.availableSeats,
        status: existing.status,
      },
      newValue: {
        availableSeats: updated.availableSeats,
        status: updated.status,
      },
    });

    res.json({ project: updated });
  } catch (err) {
    next(err);
  }
});

// Delete a project opening (ADMIN_RMG / leadership only)
router.delete('/:id', requireAdminRmg, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.projectOpening.findUnique({
      where: { id: String(req.params.id) },
    });
    if (!existing) {
      throw new AppError(404, 'Project opening not found');
    }

    await prisma.projectOpening.delete({ where: { id: existing.id } });

    await recordAudit({
      actorUserId: req.user!.id,
      action: 'DELETE_PROJECT_OPENING',
      entityType: 'ProjectOpening',
      entityId: existing.id,
      previousValue: { projectName: existing.projectName, roleTitle: existing.roleTitle },
    });

    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
