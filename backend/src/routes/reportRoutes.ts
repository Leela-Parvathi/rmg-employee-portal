import { Router, Request, Response, NextFunction } from 'express';
import ExcelJS from 'exceljs';
import { AllocationStatus, AvailabilityStatus, DocumentType } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { authenticate } from '../middleware/authenticate';
import { requireAdminRmg } from '../middleware/authorize';
import { calculateProfileCompleteness } from '../utils/completeness';

const router = Router();
router.use(authenticate, requireAdminRmg);

// Dashboard overview statistics
router.get('/overview', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const now = new Date();

    const employees = await prisma.employee.findMany({
      include: {
        skills: true,
        projects: true,
        documents: {
          where: { isActive: true, documentType: DocumentType.RESUME },
          select: { id: true, documentType: true, isActive: true },
        },
        availability: true,
        allocations: { where: { status: AllocationStatus.ACTIVE } },
      },
    });

    const statusCounts: Record<AvailabilityStatus, number> = {
      AVAILABLE: 0,
      ALLOCATED: 0,
      IN_INTERVIEW: 0,
    };

    let incompleteProfiles = 0;

    for (const emp of employees) {
      const st = emp.availability?.status ?? AvailabilityStatus.AVAILABLE;
      statusCounts[st]++;

      const comp = calculateProfileCompleteness({
        fullName: emp.fullName,
        phoneNumber: emp.phoneNumber,
        designation: emp.designation,
        department: emp.department,
        location: emp.location,
        professionalSummary: emp.professionalSummary,
        educationSummary: emp.educationSummary,
        skillsCount: emp.skills.length,
        projectsCount: emp.projects.length,
        hasActiveResume: emp.documents.length > 0,
      });
      if (!comp.isComplete) incompleteProfiles++;
    }

    const upcomingInterviews = await prisma.interview.findMany({
      where: {
        status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
        OR: [{ interviewDate: null }, { interviewDate: { gte: new Date() } }],
      },
      orderBy: { interviewDate: 'asc' },
      take: 10,
      include: {
        employee: {
          select: { id: true, employeeCode: true, fullName: true },
        },
      },
    });

    const recentlyUpdated = await prisma.employee.findMany({
      orderBy: { lastProfileUpdatedAt: 'desc' },
      take: 8,
      select: {
        id: true,
        employeeCode: true,
        fullName: true,
        designation: true,
        location: true,
        lastProfileUpdatedAt: true,
        availability: { select: { status: true } },
      },
    });

    res.json({
      stats: {
        totalEmployees: employees.length,
        available: statusCounts.AVAILABLE,
        allocated: statusCounts.ALLOCATED,
        inInterview: statusCounts.IN_INTERVIEW,
        incompleteProfiles,
      },
      statusDistribution: Object.entries(statusCounts).map(([status, count]) => ({
        status,
        count,
      })),
      upcomingInterviews,
      recentlyUpdated,
    });
  } catch (err) {
    next(err);
  }
});

// Detailed analytics reports
router.get('/analytics', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [employees, skills, allocations, interviews] = await Promise.all([
      prisma.employee.findMany({ include: { availability: true } }),
      prisma.employeeSkill.findMany(),
      prisma.projectAllocation.findMany({
        where: { status: AllocationStatus.ACTIVE },
        include: {
          employee: { select: { employeeCode: true, fullName: true, designation: true } },
        },
      }),
      prisma.interview.findMany(),
    ]);

    // Skill distribution
    const skillMap = new Map<string, Set<string>>();
    for (const s of skills) {
      const key = s.skillName.trim();
      if (!skillMap.has(key)) skillMap.set(key, new Set());
      skillMap.get(key)!.add(s.employeeId);
    }
    const skillDistribution = Array.from(skillMap.entries())
      .map(([technology, empSet]) => ({ technology, employeeCount: empSet.size }))
      .sort((a, b) => b.employeeCount - a.employeeCount)
      .slice(0, 15);

    // Experience buckets
    const expBuckets = [
      { range: '0-2 years', count: 0 },
      { range: '2-5 years', count: 0 },
      { range: '5-8 years', count: 0 },
      { range: '8-12 years', count: 0 },
      { range: '12+ years', count: 0 },
    ];
    for (const e of employees) {
      const y = e.totalExperienceYears;
      if (y < 2) expBuckets[0].count++;
      else if (y < 5) expBuckets[1].count++;
      else if (y < 8) expBuckets[2].count++;
      else if (y < 12) expBuckets[3].count++;
      else expBuckets[4].count++;
    }

    // Bench report
    const now = Date.now();
    const benchReport = employees
      .filter((e) => (e.availability?.status ?? AvailabilityStatus.AVAILABLE) === AvailabilityStatus.AVAILABLE)
      .map((e) => ({
        employeeId: e.id,
        employeeCode: e.employeeCode,
        fullName: e.fullName,
        designation: e.designation,
        location: e.location,
        availableSince: e.availability?.benchStartDate ?? e.createdAt,
        benchDays: Math.max(
          0,
          Math.floor(
            (now - new Date(e.availability?.benchStartDate ?? e.createdAt).getTime()) / 86400000
          )
        ),
      }))
      .sort((a, b) => b.benchDays - a.benchDays);

    // Interview summary
    const interviewSummary = {
      total: interviews.length,
      scheduled: interviews.filter((i) => i.status === 'SCHEDULED').length,
      completed: interviews.filter((i) => i.status === 'COMPLETED').length,
      selected: interviews.filter((i) => i.result === 'SELECTED').length,
      rejected: interviews.filter((i) => i.result === 'REJECTED').length,
      pending: interviews.filter((i) => i.result === 'PENDING').length,
    };

    res.json({
      skillDistribution,
      experienceDistribution: expBuckets,
      activeAllocations: allocations,
      benchReport,
      interviewSummary,
    });
  } catch (err) {
    next(err);
  }
});

// Export report to CSV or XLSX (excludes personal/confidential info)
router.get('/export', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const type = String(req.query.type || 'availability');
    const format = String(req.query.format || 'xlsx').toLowerCase();

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Report');

    if (type === 'allocations') {
      sheet.columns = [
        { header: 'Employee ID', key: 'employeeCode', width: 15 },
        { header: 'Employee Name', key: 'fullName', width: 25 },
        { header: 'Project', key: 'projectName', width: 25 },
        { header: 'Role', key: 'role', width: 20 },
        { header: 'Manager', key: 'reportingManager', width: 20 },
        { header: 'Start Date', key: 'startDate', width: 15 },
        { header: 'Expected Release', key: 'expectedEndDate', width: 18 },
      ];
      const allocs = await prisma.projectAllocation.findMany({
        where: { status: AllocationStatus.ACTIVE },
        include: { employee: true },
      });
      for (const a of allocs) {
        sheet.addRow({
          employeeCode: a.employee.employeeCode,
          fullName: a.employee.fullName,
          projectName: a.projectName,
          role: a.role,
          reportingManager: a.reportingManager ?? '',
          startDate: a.startDate.toISOString().slice(0, 10),
          expectedEndDate: a.expectedEndDate.toISOString().slice(0, 10),
        });
      }
    } else if (type === 'bench') {
      sheet.columns = [
        { header: 'Employee ID', key: 'employeeCode', width: 15 },
        { header: 'Employee Name', key: 'fullName', width: 25 },
        { header: 'Designation', key: 'designation', width: 22 },
        { header: 'Location', key: 'location', width: 18 },
        { header: 'Experience (Yrs)', key: 'experience', width: 16 },
        { header: 'Bench Days', key: 'benchDays', width: 14 },
      ];
      const emps = await prisma.employee.findMany({
        where: { availability: { status: AvailabilityStatus.AVAILABLE } },
        include: { availability: true },
      });
      const now = Date.now();
      for (const e of emps) {
        const start = e.availability?.benchStartDate ?? e.createdAt;
        sheet.addRow({
          employeeCode: e.employeeCode,
          fullName: e.fullName,
          designation: e.designation,
          location: e.location ?? '',
          experience: e.totalExperienceYears,
          benchDays: Math.max(0, Math.floor((now - new Date(start).getTime()) / 86400000)),
        });
      }
    } else {
      sheet.columns = [
        { header: 'Employee ID', key: 'employeeCode', width: 15 },
        { header: 'Full Name', key: 'fullName', width: 25 },
        { header: 'Designation', key: 'designation', width: 22 },
        { header: 'Department', key: 'department', width: 20 },
        { header: 'Category', key: 'workCategory', width: 14 },
        { header: 'Experience (Yrs)', key: 'experience', width: 16 },
        { header: 'Status', key: 'status', width: 20 },
        { header: 'Primary Skills', key: 'skills', width: 35 },
      ];
      const emps = await prisma.employee.findMany({
        include: { availability: true, skills: { where: { isPrimary: true } } },
        orderBy: { employeeCode: 'asc' },
      });
      for (const e of emps) {
        sheet.addRow({
          employeeCode: e.employeeCode,
          fullName: e.fullName,
          designation: e.designation,
          department: e.department,
          workCategory: e.workCategory,
          experience: e.totalExperienceYears,
          status: e.availability?.status ?? 'AVAILABLE',
          skills: e.skills.map((s) => s.skillName).join(', '),
        });
      }
    }

    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="rmg-${type}-report.csv"`);
      await workbook.csv.write(res);
      res.end();
      return;
    }

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="rmg-${type}-report.xlsx"`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    next(err);
  }
});

export default router;
