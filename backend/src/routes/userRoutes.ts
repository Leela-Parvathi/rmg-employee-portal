import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import ExcelJS from 'exceljs';
import path from 'path';
import { randomInt } from 'crypto';
import { AvailabilityStatus, UserType } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { authenticate } from '../middleware/authenticate';
import { requireAdminRmg } from '../middleware/authorize';
import { uploadImportSheet } from '../middleware/upload';
import { createUserSchema, updateUserSchema } from '../validators/schemas';
import { isEmailConfigured, sendLoginDetails } from '../services/emailService';
import { recordAudit } from '../utils/audit';
import { AppError } from '../middleware/errorHandler';

const router = Router();

// No look-alike characters (0/O, 1/l/I), so it is easy to type from an email
const PASSWORD_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
function generatePassword(): string {
  return Array.from({ length: 12 }, () => PASSWORD_CHARS[randomInt(PASSWORD_CHARS.length)]).join('');
}

/** Send the login email; returns null on success or a reason RMG can act on. */
async function trySendLogin(to: string, name: string, password: string): Promise<string | null> {
  if (!isEmailConfigured()) {
    return 'Email is not set up yet. Add the SMTP settings in backend/.env and restart the backend.';
  }
  try {
    await sendLoginDetails({ to, name, password });
    return null;
  } catch (err) {
    console.error('Login email failed:', err instanceof Error ? err.message : err);
    return 'The mail server did not accept the email. Check the SMTP settings and the email address.';
  }
}

router.use(authenticate, requireAdminRmg);

// List all users
router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        userType: true,
        accountStatus: true,
        isLoginEnabled: true,
        employeeId: true,
        createdAt: true,
        updatedAt: true,
        employee: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            designation: true,
            department: true,
            tier: true,
          },
        },
      },
    });
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

// Create user account (ADMIN_RMG can have null employeeId; EMPLOYEE must link to an existing employee)
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = createUserSchema.parse(req.body);
    const email = data.email.toLowerCase().trim();

    const existingEmail = await prisma.user.findUnique({ where: { email } });
    if (existingEmail) {
      throw new AppError(409, 'A user with this email already exists');
    }

    let linkedEmployeeId = data.employeeId ?? null;
    let recipientName = data.fullName?.trim() || 'there';

    if (!linkedEmployeeId && data.userType === UserType.EMPLOYEE) {
      const fullName = data.fullName?.trim();
      const employeeCode = data.employeeCode?.trim().toUpperCase();
      const tier = data.tier?.trim();

      if (!fullName || !employeeCode || !tier) {
        throw new AppError(400, 'Name, Employee ID, and Tier are required for an employee account');
      }

      const matchedEmp = await prisma.employee.findFirst({
        where: { OR: [{ email }, { employeeCode }] },
      });

      if (matchedEmp) {
        const existingLink = await prisma.user.findUnique({
          where: { employeeId: matchedEmp.id },
        });
        if (existingLink) {
          throw new AppError(409, 'This employee already has a user account');
        }
        const updatedEmp = await prisma.employee.update({
          where: { id: matchedEmp.id },
          data: { fullName, employeeCode, email, tier },
        });
        linkedEmployeeId = updatedEmp.id;
        recipientName = updatedEmp.fullName;
      } else {
        const createdEmp = await prisma.employee.create({
          data: {
            employeeCode,
            fullName,
            email,
            tier,
            designation: 'Employee',
            department: 'General',
            joiningDate: new Date(),
            totalExperienceYears: 0,
            availability: {
              create: {
                status: AvailabilityStatus.AVAILABLE,
                totalAllocationPct: 0,
                benchStartDate: new Date(),
                updatedById: req.user!.id,
              },
            },
          },
        });
        linkedEmployeeId = createdEmp.id;
        recipientName = createdEmp.fullName;
      }
    } else if (linkedEmployeeId) {
      const emp = await prisma.employee.findUnique({ where: { id: linkedEmployeeId } });
      if (!emp) {
        throw new AppError(404, 'Linked employee not found');
      }
      recipientName = emp.fullName;
      const existingLink = await prisma.user.findUnique({
        where: { employeeId: linkedEmployeeId },
      });
      if (existingLink) {
        throw new AppError(409, 'This employee already has a user account');
      }
    }

    const password = generatePassword();
    const passwordHash = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        userType: data.userType,
        employeeId: linkedEmployeeId,
        accountStatus: data.accountStatus,
        isLoginEnabled: true,
      },
      select: {
        id: true,
        email: true,
        userType: true,
        accountStatus: true,
        isLoginEnabled: true,
        employeeId: true,
        createdAt: true,
      },
    });

    await recordAudit({
      actorUserId: req.user!.id,
      action: 'CREATE_USER',
      entityType: 'User',
      entityId: user.id,
      newValue: {
        email: user.email,
        userType: user.userType,
        accountStatus: user.accountStatus,
        isLoginEnabled: user.isLoginEnabled,
        employeeId: user.employeeId,
      },
    });

    const emailError = await trySendLogin(email, recipientName, password);
    // The password is returned only if the email failed, so RMG can share it another way
    res.status(201).json({
      user,
      emailSent: emailError === null,
      ...(emailError ? { emailError, temporaryPassword: password } : {}),
    });
  } catch (err) {
    next(err);
  }
});

// Email a new password to an existing user (the old one keeps working if sending fails)
router.post('/:id/send-login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: String(req.params.id) },
      include: { employee: { select: { fullName: true } } },
    });
    if (!user) throw new AppError(404, 'User not found');
    if (user.id === req.user!.id) {
      throw new AppError(400, 'You cannot reset your own password here');
    }
    if (user.accountStatus !== 'ACTIVE' || !user.isLoginEnabled) {
      throw new AppError(400, 'Activate the account and enable login first');
    }

    const password = generatePassword();
    const passwordHash = await bcrypt.hash(password, 10);
    const emailError = await trySendLogin(user.email, user.employee?.fullName ?? 'there', password);
    if (emailError) throw new AppError(502, `${emailError} The old password still works.`);

    await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });
    await recordAudit({
      actorUserId: req.user!.id,
      action: 'SEND_LOGIN_EMAIL',
      entityType: 'User',
      entityId: user.id,
      newValue: { email: user.email },
    });
    res.json({ emailSent: true });
  } catch (err) {
    next(err);
  }
});

// Update user account (toggle accountStatus, isLoginEnabled, password, userType)
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = updateUserSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) {
      throw new AppError(404, 'User not found');
    }

    const updatePayload: Record<string, unknown> = {};
    if (data.email !== undefined) updatePayload.email = data.email.toLowerCase().trim();
    if (data.userType !== undefined) updatePayload.userType = data.userType;
    if (data.accountStatus !== undefined) updatePayload.accountStatus = data.accountStatus;
    if (data.isLoginEnabled !== undefined) updatePayload.isLoginEnabled = data.isLoginEnabled;
    if (data.password !== undefined) {
      updatePayload.passwordHash = await bcrypt.hash(data.password, 10);
    }

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: updatePayload,
      select: {
        id: true,
        email: true,
        userType: true,
        accountStatus: true,
        isLoginEnabled: true,
        employeeId: true,
        updatedAt: true,
      },
    });

    await recordAudit({
      actorUserId: req.user!.id,
      action: 'UPDATE_USER',
      entityType: 'User',
      entityId: updated.id,
      previousValue: {
        email: existing.email,
        userType: existing.userType,
        accountStatus: existing.accountStatus,
        isLoginEnabled: existing.isLoginEnabled,
      },
      newValue: {
        email: updated.email,
        userType: updated.userType,
        accountStatus: updated.accountStatus,
        isLoginEnabled: updated.isLoginEnabled,
      },
    });

    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
});

// Bulk Employee Import (CSV or XLSX) — does NOT auto-create active login accounts
type ImportOutcome =
  | 'imported'
  | 'already_existing'
  | 'duplicate_employee_code'
  | 'duplicate_email'
  | 'invalid_or_missing';

interface ImportRowReport {
  rowNumber: number;
  employeeCode?: string;
  email?: string;
  outcome: ImportOutcome;
  reason: string;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

router.post(
  '/import',
  uploadImportSheet.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw new AppError(400, 'Please upload a CSV or XLSX file');
      }

      const ext = path.extname(req.file.originalname).toLowerCase();
      const rawRows: Array<{ rowNumber: number; values: Record<string, string> }> = [];

      if (ext === '.csv') {
        const text = req.file.buffer.toString('utf-8').replace(/^\uFEFF/, '');
        const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
        if (lines.length < 2) {
          throw new AppError(400, 'CSV file must contain a header row and at least one data row');
        }
        const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));
        for (let i = 1; i < lines.length; i++) {
          const cols = parseCsvLine(lines[i]);
          const values: Record<string, string> = {};
          headers.forEach((h, idx) => {
            values[h] = (cols[idx] ?? '').trim();
          });
          rawRows.push({ rowNumber: i + 1, values });
        }
      } else {
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(req.file.buffer as unknown as ExcelJS.Buffer);
        const sheet = workbook.worksheets[0];
        if (!sheet || sheet.rowCount < 2) {
          throw new AppError(400, 'Excel file must contain a header row and at least one data row');
        }
        const headerRow = sheet.getRow(1);
        const headers: string[] = [];
        headerRow.eachCell((cell, colNumber) => {
          headers[colNumber] = String(cell.value ?? '')
            .trim()
            .toLowerCase()
            .replace(/\s+/g, '_');
        });
        for (let r = 2; r <= sheet.rowCount; r++) {
          const row = sheet.getRow(r);
          const values: Record<string, string> = {};
          let hasData = false;
          headers.forEach((h, colNumber) => {
            if (!h) return;
            const val = String(row.getCell(colNumber).value ?? '').trim();
            if (val) hasData = true;
            values[h] = val;
          });
          if (hasData) {
            rawRows.push({ rowNumber: r, values });
          }
        }
      }

      const existingEmployees = await prisma.employee.findMany({
        select: { employeeCode: true, email: true },
      });
      const dbCodes = new Set(existingEmployees.map((e) => e.employeeCode.toUpperCase()));
      const dbEmails = new Set(existingEmployees.map((e) => e.email.toLowerCase()));
      const seenCodesInFile = new Set<string>();
      const seenEmailsInFile = new Set<string>();

      const results: ImportRowReport[] = [];
      let importedCount = 0;

      for (const row of rawRows) {
        const v = row.values;
        const employeeCode = (v.employee_code || v.employee_id || v.emp_id || '').toUpperCase();
        const fullName = v.full_name || v.name || '';
        const email = (v.email || '').toLowerCase();
        const designation = v.designation || '';
        const department = v.department || '';
        const location = v.location || null;
        const phoneNumber = v.phone_number || v.phone || null;
        const expRaw = v.experience || v.total_experience_years || '0';
        const totalExperienceYears = Number(expRaw);
        const joiningDateRaw = v.joining_date || new Date().toISOString().slice(0, 10);
        const joiningDate = new Date(joiningDateRaw);

        if (
          !employeeCode ||
          !fullName ||
          !email ||
          !email.includes('@') ||
          !designation ||
          !department ||
          Number.isNaN(totalExperienceYears) ||
          totalExperienceYears < 0 ||
          Number.isNaN(joiningDate.getTime())
        ) {
          results.push({
            rowNumber: row.rowNumber,
            employeeCode: employeeCode || undefined,
            email: email || undefined,
            outcome: 'invalid_or_missing',
            reason:
              'Missing or invalid required fields (employee_code, full_name, valid email, designation, department, non-negative experience)',
          });
          continue;
        }

        if (dbCodes.has(employeeCode) && dbEmails.has(email)) {
          results.push({
            rowNumber: row.rowNumber,
            employeeCode,
            email,
            outcome: 'already_existing',
            reason: 'Employee already exists in the database',
          });
          continue;
        }

        if (dbCodes.has(employeeCode) || seenCodesInFile.has(employeeCode)) {
          results.push({
            rowNumber: row.rowNumber,
            employeeCode,
            email,
            outcome: 'duplicate_employee_code',
            reason: `Duplicate employee code: ${employeeCode}`,
          });
          continue;
        }

        if (dbEmails.has(email) || seenEmailsInFile.has(email)) {
          results.push({
            rowNumber: row.rowNumber,
            employeeCode,
            email,
            outcome: 'duplicate_email',
            reason: `Duplicate email: ${email}`,
          });
          continue;
        }

        const emp = await prisma.employee.create({
          data: {
            employeeCode,
            fullName,
            email,
            phoneNumber,
            designation,
            department,
            location,
            joiningDate,
            totalExperienceYears,
            availability: {
              create: {
                status: AvailabilityStatus.AVAILABLE,
                totalAllocationPct: 0,
                benchStartDate: new Date(),
                updatedById: req.user!.id,
              },
            },
          },
        });

        seenCodesInFile.add(employeeCode);
        seenEmailsInFile.add(email);
        dbCodes.add(employeeCode);
        dbEmails.add(email);
        importedCount++;

        results.push({
          rowNumber: row.rowNumber,
          employeeCode: emp.employeeCode,
          email: emp.email,
          outcome: 'imported',
          reason: 'Imported successfully (login not auto-enabled)',
        });
      }

      await recordAudit({
        actorUserId: req.user!.id,
        action: 'BULK_IMPORT_EMPLOYEES',
        entityType: 'Employee',
        entityId: 'BULK',
        newValue: {
          totalRows: rawRows.length,
          importedCount,
          failedCount: rawRows.length - importedCount,
        },
      });

      res.json({
        summary: {
          totalRows: rawRows.length,
          imported: importedCount,
          failed: rawRows.length - importedCount,
        },
        results,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Basic Audit Log viewer (ADMIN_RMG only)
router.get('/audit-logs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const logs = await prisma.auditLog.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        actor: {
          select: { id: true, email: true, userType: true },
        },
      },
    });
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

export default router;
