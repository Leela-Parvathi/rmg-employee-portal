import { Router, Request, Response, NextFunction } from 'express';
import { AvailabilityStatus, DocumentType, Prisma, UserType } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { authenticate } from '../middleware/authenticate';
import { requireAdminRmg, requireSelfOrAdminRmg } from '../middleware/authorize';
import {
  adminEmployeeCreateSchema,
  adminEmployeeUpdateSchema,
  employeeSelfUpdateSchema,
  projectCreateSchema,
  projectUpdateSchema,
  skillCreateSchema,
  skillUpdateSchema,
} from '../validators/schemas';
import { calculateProfileCompleteness } from '../utils/completeness';
import { recordAudit } from '../utils/audit';
import { AppError } from '../middleware/errorHandler';

const router = Router();
router.use(authenticate);

function sanitizeEmployeeForViewer(
  emp: any,
  viewerUserType: UserType,
  viewerEmployeeId: string | null
) {
  const isAdmin = viewerUserType === UserType.ADMIN_RMG;
  const isSelf = viewerEmployeeId === emp.id;

  const activeResume = (emp.documents || []).find(
    (d: any) => d.documentType === DocumentType.RESUME && d.isActive
  );

  const completeness = calculateProfileCompleteness({
    fullName: emp.fullName,
    phoneNumber: emp.phoneNumber,
    designation: emp.designation,
    department: emp.department,
    location: emp.location,
    professionalSummary: emp.professionalSummary,
    educationSummary: emp.educationSummary,
    skillsCount: (emp.skills || []).length,
    projectsCount: (emp.projects || []).length,
    hasActiveResume: Boolean(activeResume),
  });

  const availability = emp.availability
    ? {
        status: emp.availability.status,
        totalAllocationPct: emp.availability.totalAllocationPct,
        availableFromDate: emp.availability.availableFromDate,
        expectedReleaseDate: emp.availability.expectedReleaseDate,
        benchStartDate: isAdmin ? emp.availability.benchStartDate : undefined,
        internalNotes: isAdmin ? emp.availability.internalNotes : undefined,
        updatedAt: emp.availability.updatedAt,
      }
    : null;

  const interviews = isAdmin
    ? emp.interviews || []
    : isSelf
      ? (emp.interviews || [])
          .filter((i: any) => i.isStatusShared)
          .map((i: any) => ({
            id: i.id,
            clientName: i.clientName,
            projectOrOpportunity: i.projectOrOpportunity,
            interviewDate: i.interviewDate,
            roundName: i.roundName,
            status: i.status,
            result: i.result,
            sharedFeedback: i.sharedFeedback,
          }))
      : [];

  return {
    id: emp.id,
    employeeCode: emp.employeeCode,
    fullName: emp.fullName,
    email: emp.email,
    phoneNumber: isAdmin || isSelf ? emp.phoneNumber : null,
    designation: emp.designation,
    department: emp.department,
    tier: emp.tier ?? null,
    workCategory: emp.workCategory || 'Developer',
    location: emp.location,
    joiningDate: emp.joiningDate,
    totalExperienceYears: emp.totalExperienceYears,
    previousProjectName: emp.previousProjectName ?? null,
    previousManagerName: emp.previousManagerName ?? null,
    currentProjectName: emp.currentProjectName ?? null,
    currentManagerName: emp.currentManagerName ?? null,
    domain: emp.domain ?? null,
    professionalSummary: emp.professionalSummary,
    educationSummary: emp.educationSummary,
    lastProfileUpdatedAt: emp.lastProfileUpdatedAt,
    skills: emp.skills || [],
    projects: emp.projects || [],
    documents: isAdmin || isSelf ? emp.documents || [] : [],
    availability,
    allocations: isAdmin
      ? emp.allocations || []
      : (emp.allocations || []).map((a: any) => ({
          id: a.id,
          projectName: a.projectName,
          role: a.role,
          reportingManager: a.reportingManager,
          startDate: a.startDate,
          expectedEndDate: a.expectedEndDate,
          status: a.status,
        })),
    interviews,
    user: isAdmin ? emp.user ?? null : undefined,
    completeness,
  };
}

// Paginated Employee Directory with search, filters, sorting
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 12, 1), 100);
    const skip = (page - 1) * limit;

    const search = (req.query.search as string | undefined)?.trim();
    const skillsParam = (req.query.skills as string | undefined)?.trim();
    const primaryOnly = req.query.primaryOnly === 'true';
    const minExp = req.query.minExp !== undefined && req.query.minExp !== '' ? Number(req.query.minExp) : undefined;
    const maxExp = req.query.maxExp !== undefined && req.query.maxExp !== '' ? Number(req.query.maxExp) : undefined;
    const status = req.query.status as AvailabilityStatus | undefined;
    const location = (req.query.location as string | undefined)?.trim();
    const department = (req.query.department as string | undefined)?.trim();
    const designation = (req.query.designation as string | undefined)?.trim();
    const incompleteOnly = req.query.incompleteOnly === 'true';
    const sortBy = (req.query.sortBy as string) || 'fullName';
    const sortOrder = req.query.sortOrder === 'desc' ? 'desc' : 'asc';

    const where: Prisma.EmployeeWhereInput = {};
    const andConditions: Prisma.EmployeeWhereInput[] = [];

    if (search) {
      andConditions.push({
        OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { employeeCode: { contains: search, mode: 'insensitive' } },
          { designation: { contains: search, mode: 'insensitive' } },
          { skills: { some: { skillName: { contains: search, mode: 'insensitive' } } } },
          { projects: { some: { projectName: { contains: search, mode: 'insensitive' } } } },
          { allocations: { some: { projectName: { contains: search, mode: 'insensitive' } } } },
        ],
      });
    }

    if (skillsParam) {
      const skillList = skillsParam
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      for (const skill of skillList) {
        andConditions.push({
          skills: {
            some: {
              skillName: { contains: skill, mode: 'insensitive' },
              ...(primaryOnly ? { isPrimary: true } : {}),
            },
          },
        });
      }
    }

    if (minExp !== undefined && !Number.isNaN(minExp)) {
      andConditions.push({ totalExperienceYears: { gte: minExp } });
    }
    if (maxExp !== undefined && !Number.isNaN(maxExp)) {
      andConditions.push({ totalExperienceYears: { lte: maxExp } });
    }
    if (status) {
      andConditions.push({ availability: { status } });
    }
    if (location) {
      andConditions.push({ location: { contains: location, mode: 'insensitive' } });
    }
    if (department) {
      andConditions.push({ department: { contains: department, mode: 'insensitive' } });
    }
    if (designation) {
      andConditions.push({ designation: { contains: designation, mode: 'insensitive' } });
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    let orderBy: Prisma.EmployeeOrderByWithRelationInput = { fullName: sortOrder };
    if (sortBy === 'experience') orderBy = { totalExperienceYears: sortOrder };
    else if (sortBy === 'updated') orderBy = { lastProfileUpdatedAt: sortOrder };
    else if (sortBy === 'availability') orderBy = { availability: { status: sortOrder } };
    else if (sortBy === 'releaseDate') orderBy = { availability: { expectedReleaseDate: sortOrder } };

    const [rawEmployees, total] = await Promise.all([
      prisma.employee.findMany({
        where,
        orderBy,
        skip: incompleteOnly ? 0 : skip,
        take: incompleteOnly ? 500 : limit,
        include: {
          skills: true,
          projects: { orderBy: { startDate: 'desc' } },
          documents: {
            where: { isActive: true },
            select: {
              id: true,
              employeeId: true,
              documentType: true,
              fileName: true,
              storageKey: true,
              mimeType: true,
              fileSize: true,
              isActive: true,
              uploadedById: true,
              uploadedAt: true,
            },
          },
          availability: true,
          allocations: { where: { status: 'ACTIVE' } },
          user: {
            select: {
              id: true,
              email: true,
              userType: true,
              accountStatus: true,
              isLoginEnabled: true,
            },
          },
        },
      }),
      prisma.employee.count({ where }),
    ]);

    let items = rawEmployees.map((emp) =>
      sanitizeEmployeeForViewer(emp, req.user!.userType, req.user!.employeeId)
    );

    let effectiveTotal = total;
    if (incompleteOnly && req.user!.userType === UserType.ADMIN_RMG) {
      items = items.filter((e) => !e.completeness.isComplete);
      effectiveTotal = items.length;
      items = items.slice(skip, skip + limit);
    }

    res.json({
      employees: items,
      pagination: {
        page,
        limit,
        total: effectiveTotal,
        totalPages: Math.ceil(effectiveTotal / limit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Create employee (ADMIN_RMG only)
router.post('/', requireAdminRmg, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = adminEmployeeCreateSchema.parse(req.body);
    const employeeCode = data.employeeCode.toUpperCase().trim();
    const email = data.email.toLowerCase().trim();

    const dup = await prisma.employee.findFirst({
      where: { OR: [{ employeeCode }, { email }] },
    });
    if (dup) {
      throw new AppError(409, 'Employee with this code or email already exists');
    }

    const emp = await prisma.employee.create({
      data: {
        ...data,
        employeeCode,
        email,
        joiningDate: new Date(data.joiningDate),
        availability: {
          create: {
            status: AvailabilityStatus.AVAILABLE,
            totalAllocationPct: 0,
            benchStartDate: new Date(),
            updatedById: req.user!.id,
          },
        },
      },
      include: { availability: true },
    });

    await recordAudit({
      actorUserId: req.user!.id,
      action: 'CREATE_EMPLOYEE',
      entityType: 'Employee',
      entityId: emp.id,
      newValue: { employeeCode: emp.employeeCode, email: emp.email, fullName: emp.fullName },
    });

    res.status(201).json({ employee: emp });
  } catch (err) {
    next(err);
  }
});

// Get own profile shortcut
router.get('/me', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user!.employeeId) {
      throw new AppError(404, 'No employee profile linked to this account');
    }
    const emp = await prisma.employee.findUnique({
      where: { id: req.user!.employeeId },
      include: {
        skills: { orderBy: [{ isPrimary: 'desc' }, { skillName: 'asc' }] },
        projects: { orderBy: { startDate: 'desc' } },
        documents: {
          orderBy: { uploadedAt: 'desc' },
          select: {
            id: true,
            employeeId: true,
            documentType: true,
            fileName: true,
            storageKey: true,
            mimeType: true,
            fileSize: true,
            isActive: true,
            uploadedById: true,
            uploadedAt: true,
          },
        },
        availability: true,
        allocations: { orderBy: { startDate: 'desc' } },
        interviews: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!emp) {
      throw new AppError(404, 'Employee not found');
    }
    res.json({
      employee: sanitizeEmployeeForViewer(emp, req.user!.userType, req.user!.employeeId),
    });
  } catch (err) {
    next(err);
  }
});

// Get employee by ID
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const emp = await prisma.employee.findUnique({
      where: { id: String(req.params.id) },
      include: {
        skills: { orderBy: [{ isPrimary: 'desc' }, { skillName: 'asc' }] },
        projects: { orderBy: { startDate: 'desc' } },
        documents: {
          orderBy: { uploadedAt: 'desc' },
          select: {
            id: true,
            employeeId: true,
            documentType: true,
            fileName: true,
            storageKey: true,
            mimeType: true,
            fileSize: true,
            isActive: true,
            uploadedById: true,
            uploadedAt: true,
          },
        },
        availability: true,
        allocations: { orderBy: { startDate: 'desc' } },
        interviews: { orderBy: { createdAt: 'desc' } },
        user: {
          select: {
            id: true,
            email: true,
            userType: true,
            accountStatus: true,
            isLoginEnabled: true,
          },
        },
      },
    });
    if (!emp) {
      throw new AppError(404, 'Employee not found');
    }
    res.json({
      employee: sanitizeEmployeeForViewer(emp, req.user!.userType, req.user!.employeeId),
    });
  } catch (err) {
    next(err);
  }
});

// Update employee profile (strict allowlist for EMPLOYEE, full edit for ADMIN_RMG)
router.put(
  '/:id',
  requireSelfOrAdminRmg('id'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.employee.findUnique({ where: { id: String(req.params.id) } });
      if (!existing) {
        throw new AppError(404, 'Employee not found');
      }

      let updateData: Record<string, unknown>;
      if (req.user!.userType === UserType.ADMIN_RMG) {
        const parsed = adminEmployeeUpdateSchema.parse(req.body);
        updateData = {
          ...parsed,
          ...(parsed.employeeCode ? { employeeCode: parsed.employeeCode.toUpperCase().trim() } : {}),
          ...(parsed.email ? { email: parsed.email.toLowerCase().trim() } : {}),
          ...(parsed.joiningDate ? { joiningDate: new Date(parsed.joiningDate) } : {}),
          lastProfileUpdatedAt: new Date(),
        };
      } else {
        // Strict allowlist: throws 403 if employee tries to pass restricted fields
        const allowedKeys = new Set([
          'designation',
          'phoneNumber',
          'workCategory',
          'totalExperienceYears',
          'previousProjectName',
          'previousManagerName',
          'currentProjectName',
          'currentManagerName',
          'domain',
          'professionalSummary',
          'educationSummary',
        ]);
        const submittedKeys = Object.keys(req.body || {});
        const forbidden = submittedKeys.filter((k) => !allowedKeys.has(k));
        if (forbidden.length > 0) {
          throw new AppError(
            403,
            `Employees are not permitted to modify restricted fields: ${forbidden.join(', ')}`
          );
        }
        const parsed = employeeSelfUpdateSchema.parse(req.body);
        updateData = {
          ...parsed,
          lastProfileUpdatedAt: new Date(),
        };
      }

      const updated = await prisma.employee.update({
        where: { id: existing.id },
        data: updateData,
      });

      await recordAudit({
        actorUserId: req.user!.id,
        action: 'UPDATE_EMPLOYEE_PROFILE',
        entityType: 'Employee',
        entityId: updated.id,
        previousValue: {
          designation: existing.designation,
          department: existing.department,
          phoneNumber: existing.phoneNumber,
        },
        newValue: {
          designation: updated.designation,
          department: updated.department,
          phoneNumber: updated.phoneNumber,
        },
      });

      res.json({ employee: updated });
    } catch (err) {
      next(err);
    }
  }
);

// --- Skills CRUD ---
router.post(
  '/:id/skills',
  requireSelfOrAdminRmg('id'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = skillCreateSchema.parse(req.body);
      const skill = await prisma.employeeSkill.create({
        data: { ...data, employeeId: String(req.params.id) },
      });
      await prisma.employee.update({
        where: { id: String(req.params.id) },
        data: { lastProfileUpdatedAt: new Date() },
      });
      res.status(201).json({ skill });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/:id/skills/:skillId',
  requireSelfOrAdminRmg('id'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = skillUpdateSchema.parse(req.body);
      const existing = await prisma.employeeSkill.findFirst({
        where: { id: String(req.params.skillId), employeeId: String(req.params.id) },
      });
      if (!existing) throw new AppError(404, 'Skill not found');
      const skill = await prisma.employeeSkill.update({
        where: { id: existing.id },
        data,
      });
      await prisma.employee.update({
        where: { id: String(req.params.id) },
        data: { lastProfileUpdatedAt: new Date() },
      });
      res.json({ skill });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:id/skills/:skillId',
  requireSelfOrAdminRmg('id'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.employeeSkill.findFirst({
        where: { id: String(req.params.skillId), employeeId: String(req.params.id) },
      });
      if (!existing) throw new AppError(404, 'Skill not found');
      await prisma.employeeSkill.delete({ where: { id: existing.id } });
      await prisma.employee.update({
        where: { id: String(req.params.id) },
        data: { lastProfileUpdatedAt: new Date() },
      });
      res.json({ message: 'Skill removed' });
    } catch (err) {
      next(err);
    }
  }
);

// --- Projects CRUD ---
router.post(
  '/:id/projects',
  requireSelfOrAdminRmg('id'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = projectCreateSchema.parse(req.body);
      const project = await prisma.employeeProject.create({
        data: {
          ...data,
          employeeId: String(req.params.id),
          startDate: new Date(data.startDate),
          endDate: data.endDate && !data.isOngoing ? new Date(data.endDate) : null,
        },
      });
      await prisma.employee.update({
        where: { id: String(req.params.id) },
        data: { lastProfileUpdatedAt: new Date() },
      });
      res.status(201).json({ project });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/:id/projects/:projectId',
  requireSelfOrAdminRmg('id'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = projectUpdateSchema.parse(req.body);
      const existing = await prisma.employeeProject.findFirst({
        where: { id: String(req.params.projectId), employeeId: String(req.params.id) },
      });
      if (!existing) throw new AppError(404, 'Project not found');
      const project = await prisma.employeeProject.update({
        where: { id: existing.id },
        data: {
          ...data,
          ...(data.startDate ? { startDate: new Date(data.startDate) } : {}),
          ...(data.endDate !== undefined
            ? { endDate: data.endDate && !data.isOngoing ? new Date(data.endDate) : null }
            : {}),
        },
      });
      await prisma.employee.update({
        where: { id: String(req.params.id) },
        data: { lastProfileUpdatedAt: new Date() },
      });
      res.json({ project });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:id/projects/:projectId',
  requireSelfOrAdminRmg('id'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await prisma.employeeProject.findFirst({
        where: { id: String(req.params.projectId), employeeId: String(req.params.id) },
      });
      if (!existing) throw new AppError(404, 'Project not found');
      await prisma.employeeProject.delete({ where: { id: existing.id } });
      await prisma.employee.update({
        where: { id: String(req.params.id) },
        data: { lastProfileUpdatedAt: new Date() },
      });
      res.json({ message: 'Project removed' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
