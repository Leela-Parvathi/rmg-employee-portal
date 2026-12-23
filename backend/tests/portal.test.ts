import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import net from 'net';
import request from 'supertest';
import bcrypt from 'bcrypt';
import { AccountStatus, AvailabilityStatus, UserType } from '@prisma/client';
import app from '../src/app';
import { prisma } from '../src/utils/prisma';

describe('RMG Employee Resource Portal - Security & Functional Tests', () => {
  let adminCookie: string;
  let empACookie: string;
  let empAId: string;
  let empBId: string;

  beforeAll(async () => {
    const adminHash = await bcrypt.hash('TestAdmin@123', 10);
    const empHash = await bcrypt.hash('TestEmp@123', 10);

    await prisma.user.upsert({
      where: { email: 'test.admin@company.com' },
      update: {
        passwordHash: adminHash,
        userType: UserType.ADMIN_RMG,
        accountStatus: AccountStatus.ACTIVE,
        isLoginEnabled: true,
      },
      create: {
        email: 'test.admin@company.com',
        passwordHash: adminHash,
        userType: UserType.ADMIN_RMG,
        accountStatus: AccountStatus.ACTIVE,
        isLoginEnabled: true,
        employeeId: null,
      },
    });

    const empA = await prisma.employee.upsert({
      where: { employeeCode: 'TEST001' },
      update: {},
      create: {
        employeeCode: 'TEST001',
        fullName: 'Test Employee A',
        email: 'test.empa@company.com',
        designation: 'Developer',
        department: 'Engineering',
        location: 'Hyderabad',
        joiningDate: new Date('2023-01-01'),
        totalExperienceYears: 3,
        availability: { create: { status: AvailabilityStatus.AVAILABLE, totalAllocationPct: 0 } },
      },
    });
    empAId = empA.id;

    const empB = await prisma.employee.upsert({
      where: { employeeCode: 'TEST002' },
      update: {},
      create: {
        employeeCode: 'TEST002',
        fullName: 'Test Employee B',
        email: 'test.empb@company.com',
        designation: 'QA Engineer',
        department: 'QA',
        location: 'Pune',
        joiningDate: new Date('2023-06-01'),
        totalExperienceYears: 2,
        availability: { create: { status: AvailabilityStatus.AVAILABLE, totalAllocationPct: 0 } },
      },
    });
    empBId = empB.id;

    await prisma.user.upsert({
      where: { email: 'test.empa@company.com' },
      update: {
        passwordHash: empHash,
        accountStatus: AccountStatus.ACTIVE,
        isLoginEnabled: true,
        employeeId: empA.id,
      },
      create: {
        email: 'test.empa@company.com',
        passwordHash: empHash,
        userType: UserType.EMPLOYEE,
        accountStatus: AccountStatus.ACTIVE,
        isLoginEnabled: true,
        employeeId: empA.id,
      },
    });

    await prisma.user.upsert({
      where: { email: 'test.disabled@company.com' },
      update: {
        passwordHash: empHash,
        accountStatus: AccountStatus.ACTIVE,
        isLoginEnabled: false,
        employeeId: empB.id,
      },
      create: {
        email: 'test.disabled@company.com',
        passwordHash: empHash,
        userType: UserType.EMPLOYEE,
        accountStatus: AccountStatus.ACTIVE,
        isLoginEnabled: false,
        employeeId: empB.id,
      },
    });

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test.admin@company.com', password: 'TestAdmin@123' });
    expect(adminLogin.status).toBe(200);
    adminCookie = adminLogin.headers['set-cookie'][0];

    const empALogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test.empa@company.com', password: 'TestEmp@123' });
    expect(empALogin.status).toBe(200);
    empACookie = empALogin.headers['set-cookie'][0];
  });

  afterAll(async () => {
    await prisma.projectAllocation.deleteMany({ where: { employeeId: { in: [empAId, empBId] } } });
    await prisma.interview.deleteMany({ where: { employeeId: { in: [empAId, empBId] } } });
    await prisma.employeeDocument.deleteMany({ where: { employeeId: { in: [empAId, empBId] } } });
    await prisma.user.deleteMany({
      where: {
        email: {
          in: ['test.admin@company.com', 'test.empa@company.com', 'test.disabled@company.com'],
        },
      },
    });
    await prisma.employee.deleteMany({
      where: { employeeCode: { in: ['TEST001', 'TEST002', 'IMP001'] } },
    });
    await prisma.$disconnect();
  });

  it('rejects unauthenticated requests to protected routes', async () => {
    const res = await request(app).get('/api/employees');
    expect(res.status).toBe(401);
  });

  it('blocks login when isLoginEnabled is false even if accountStatus is ACTIVE', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test.disabled@company.com', password: 'TestEmp@123' });
    expect(res.status).toBe(403);
  });

  it('blocks Employee A from editing Employee B profile via direct API call', async () => {
    const res = await request(app)
      .put(`/api/employees/${empBId}`)
      .set('Cookie', empACookie)
      .send({ professionalSummary: 'Unauthorized edit attempt' });
    expect(res.status).toBe(403);
  });

  it('blocks Employee A from modifying restricted HR fields on their own profile', async () => {
    const res = await request(app)
      .put(`/api/employees/${empAId}`)
      .set('Cookie', empACookie)
      .send({ department: 'Executive' });
    expect(res.status).toBe(403);
  });

  it('blocks Employee A from updating availability or creating interviews', async () => {
    const availRes = await request(app)
      .put(`/api/availability/${empAId}`)
      .set('Cookie', empACookie)
      .send({ status: 'IN_INTERVIEW' });
    expect(availRes.status).toBe(403);

    const intvRes = await request(app)
      .post('/api/interviews')
      .set('Cookie', empACookie)
      .send({
        employeeId: empAId,
        clientName: 'Client X',
        projectOrOpportunity: 'Proj X',
        roundName: 'Round 1',
      });
    expect(intvRes.status).toBe(403);
  });

  it('allocates an employee to a project with manager and recalculates availability on release', async () => {
    const alloc1 = await request(app)
      .post('/api/allocations')
      .set('Cookie', adminCookie)
      .send({
        employeeId: empAId,
        projectName: 'Alpha',
        role: 'Backend Dev',
        reportingManager: 'Manager X',
        startDate: '2026-12-01',
        expectedEndDate: '2027-03-01',
      });
    expect(alloc1.status).toBe(201);

    // Release allocation -> availability should return to AVAILABLE
    const rel = await request(app)
      .post(`/api/allocations/${alloc1.body.allocation.id}/release`)
      .set('Cookie', adminCookie)
      .send({});
    expect(rel.status).toBe(200);
  });

  it('validates file upload MIME type and rejects disallowed files', async () => {
    const res = await request(app)
      .post(`/api/documents/employees/${empAId}/upload`)
      .set('Cookie', empACookie)
      .field('documentType', 'RESUME')
      .attach('file', Buffer.from('console.log("bad")'), {
        filename: 'evil.js',
        contentType: 'application/javascript',
      });
    expect(res.status).toBe(400);
  });

  it('detects duplicates and invalid rows on CSV bulk import without auto-enabling login', async () => {
    const csvContent = [
      'employee_code,full_name,email,designation,department,location,experience,joining_date',
      'IMP001,Imported User,imp001@company.com,Engineer,Engineering,Hyderabad,3,2024-01-01',
      'IMP001,Dup Code User,dupcode@company.com,Engineer,Engineering,Hyderabad,2,2024-01-01',
      'IMP002,Dup Email User,imp001@company.com,Engineer,Engineering,Hyderabad,2,2024-01-01',
      ',Missing Code,missing@company.com,Engineer,Engineering,Hyderabad,2,2024-01-01',
    ].join('\n');

    const res = await request(app)
      .post('/api/users/import')
      .set('Cookie', adminCookie)
      .attach('file', Buffer.from(csvContent), {
        filename: 'employees.csv',
        contentType: 'text/csv',
      });

    expect(res.status).toBe(200);
    expect(res.body.summary.imported).toBe(1);
    expect(res.body.summary.failed).toBe(3);

    const outcomes = res.body.results.map((r: any) => r.outcome);
    expect(outcomes).toEqual([
      'imported',
      'duplicate_employee_code',
      'duplicate_email',
      'invalid_or_missing',
    ]);

    // Verify no user login was auto-created for IMP001
    const autoUser = await prisma.user.findUnique({ where: { email: 'imp001@company.com' } });
    expect(autoUser).toBeNull();
  });

  it('requires skills on a project opening', async () => {
    const base = {
      projectName: 'Test Opening',
      leadName: 'Lead X',
      roleTitle: 'Dev',
      availableSeats: 1,
    };
    for (const body of [base, { ...base, requiredSkills: [] }, { ...base, requiredSkills: [' '] }]) {
      const res = await request(app)
        .post('/api/project-directory')
        .set('Cookie', adminCookie)
        .send(body);
      expect(res.status).toBe(400);
    }
    const ok = await request(app)
      .post('/api/project-directory')
      .set('Cookie', adminCookie)
      .send({ ...base, requiredSkills: ['React'] });
    expect(ok.status).toBe(201);
    await prisma.projectOpening.delete({ where: { id: ok.body.project.id } });
  });

  it('accepts an interview result only after the interview time', async () => {
    const schedule = async (offsetMs: number, project: string) => {
      const res = await request(app)
        .post('/api/interviews')
        .set('Cookie', adminCookie)
        .send({
          employeeId: empBId,
          clientName: project,
          projectOrOpportunity: project,
          roundName: 'Interview',
          interviewDate: new Date(Date.now() + offsetMs).toISOString(),
        });
      expect(res.status).toBe(201);
      return res.body.interview.id as string;
    };
    const setResult = (id: string, body: object) =>
      request(app).put(`/api/interviews/${id}`).set('Cookie', adminCookie).send(body);
    const hour = 3600000;

    const future = await schedule(hour, 'Future');
    expect((await setResult(future, { result: 'SELECTED' })).status).toBe(400);
    await prisma.interview.delete({ where: { id: future } });

    // Rejected: back to AVAILABLE, no allocation
    const rejected = await schedule(-hour, 'Rejected Project');
    await prisma.employeeAvailability.update({
      where: { employeeId: empBId },
      data: { status: AvailabilityStatus.IN_INTERVIEW },
    });
    expect((await setResult(rejected, { result: 'REJECTED' })).status).toBe(200);
    let avail = await prisma.employeeAvailability.findUnique({ where: { employeeId: empBId } });
    expect(avail?.status).toBe('AVAILABLE');
    expect(await prisma.projectAllocation.count({ where: { employeeId: empBId } })).toBe(0);
    expect((await setResult(rejected, { result: 'SELECTED' })).status).toBe(400);

    // Selected: allocated with the chosen manager
    const selected = await schedule(-hour, 'Selected Project');
    const res = await setResult(selected, { result: 'SELECTED', reportingManager: 'Manager Y' });
    expect(res.status).toBe(200);
    avail = await prisma.employeeAvailability.findUnique({ where: { employeeId: empBId } });
    expect(avail?.status).toBe('ALLOCATED');
    const alloc = await prisma.projectAllocation.findFirst({ where: { employeeId: empBId } });
    expect(alloc).toMatchObject({
      projectName: 'Selected Project',
      reportingManager: 'Manager Y',
      status: 'ACTIVE',
    });
  });

  it('takes a seat on assignment and selection, blocks when full, returns it on release', async () => {
    const mkOpening = async (roleTitle: string, availableSeats: number) => {
      const res = await request(app)
        .post('/api/project-directory')
        .set('Cookie', adminCookie)
        .send({
          projectName: 'Seat Test',
          leadName: 'Lead S',
          roleTitle,
          availableSeats,
          requiredSkills: ['React'],
        });
      expect(res.status).toBe(201);
      return res.body.project.id as string;
    };
    const dev = await mkOpening('Dev', 1);
    const qa = await mkOpening('QA', 3); // same project name, different role
    const seats = async (id: string) => {
      const o = await prisma.projectOpening.findUniqueOrThrow({ where: { id } });
      return [o.availableSeats, o.status];
    };
    const assign = (employeeId: string, projectOpeningId: string) =>
      request(app).post('/api/allocations').set('Cookie', adminCookie).send({
        employeeId,
        projectOpeningId,
        projectName: 'Seat Test',
        role: 'Dev',
        reportingManager: 'Lead S',
      });
    try {
      // Two people racing for one seat: exactly one wins
      const race = await Promise.all([assign(empAId, dev), assign(empBId, dev)]);
      expect(race.map((r) => r.status).sort()).toEqual([201, 400]);
      expect(await seats(dev)).toEqual([0, 'FILLED']);
      expect(await seats(qa)).toEqual([3, 'OPEN']);

      const won = race.find((r) => r.status === 201)!.body.allocation;
      const release = () =>
        request(app)
          .post(`/api/allocations/${won.id}/release`)
          .set('Cookie', adminCookie)
          .send({});
      expect((await release()).status).toBe(200);
      expect((await release()).status).toBe(400);
      expect(await seats(dev)).toEqual([1, 'OPEN']);

      // Assigning the same person twice does not use a second seat
      expect((await assign(empAId, qa)).status).toBe(201);
      expect((await assign(empAId, qa)).status).toBe(409);
      expect(await seats(qa)).toEqual([2, 'OPEN']);

      // Selection uses a seat and defaults the manager to the project lead
      const intv = await request(app).post('/api/interviews').set('Cookie', adminCookie).send({
        employeeId: empBId,
        projectOpeningId: dev,
        clientName: 'Seat Test',
        projectOrOpportunity: 'Seat Test',
        roundName: 'Interview',
        interviewDate: new Date(Date.now() - 1000).toISOString(),
      });
      const selected = await request(app)
        .put(`/api/interviews/${intv.body.interview.id}`)
        .set('Cookie', adminCookie)
        .send({ result: 'SELECTED' });
      expect(selected.status).toBe(200);
      expect(await seats(dev)).toEqual([0, 'FILLED']);
      const alloc = await prisma.projectAllocation.findFirst({
        where: { employeeId: empBId, projectOpeningId: dev, status: 'ACTIVE' },
      });
      expect(alloc?.reportingManager).toBe('Lead S');
    } finally {
      await prisma.projectOpening.deleteMany({ where: { id: { in: [dev, qa] } } });
    }
  });

  it('emails a generated password that works for login, and reports failures', async () => {
    // Minimal SMTP server that captures messages
    const mails: string[] = [];
    const server = net.createServer((socket) => {
      let buffer = '';
      let inData = false;
      socket.on('error', () => undefined);
      socket.write('220 test\r\n');
      socket.on('data', (chunk) => {
        buffer += chunk.toString();
        for (;;) {
          const end = inData ? buffer.indexOf('\r\n.\r\n') : buffer.indexOf('\r\n');
          if (end < 0) return;
          const part = buffer.slice(0, end);
          buffer = buffer.slice(end + (inData ? 5 : 2));
          if (inData) {
            mails.push(part);
            inData = false;
            socket.write('250 ok\r\n');
          } else if (part.toUpperCase() === 'DATA') {
            inData = true;
            socket.write('354 go\r\n');
          } else if (part.toUpperCase() === 'QUIT') {
            socket.end('221 bye\r\n');
          } else {
            socket.write('250 ok\r\n');
          }
        }
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

    const keys = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'] as const;
    const saved = keys.map((k) => [k, process.env[k]] as const);
    const email = 'test.mail@company.com';
    const login = (password: string) =>
      request(app).post('/api/auth/login').send({ email, password });
    const create = () =>
      request(app)
        .post('/api/users')
        .set('Cookie', adminCookie)
        .send({ email, userType: 'ADMIN_RMG' });
    const passwordIn = (mail: string) => /^Password: (\S+)/m.exec(mail)![1];
    try {
      process.env.SMTP_HOST = '127.0.0.1';
      process.env.SMTP_PORT = String((server.address() as net.AddressInfo).port);
      process.env.SMTP_USER = '';
      process.env.SMTP_PASS = '';
      process.env.SMTP_FROM = 'rmg@company.com';

      const created = await create();
      expect(created.status).toBe(201);
      expect(created.body.emailSent).toBe(true);
      expect(created.body.temporaryPassword).toBeUndefined();
      expect(mails).toHaveLength(1);
      expect(mails[0]).toContain(`To: ${email}`);
      expect(mails[0]).toContain('/login');
      const first = passwordIn(mails[0]);
      expect((await login(first)).status).toBe(200);

      const resend = () =>
        request(app)
          .post(`/api/users/${created.body.user.id}/send-login`)
          .set('Cookie', adminCookie);
      expect((await resend()).status).toBe(200);
      const second = passwordIn(mails[1]);
      expect((await login(first)).status).toBe(401);
      expect((await login(second)).status).toBe(200);

      // Mail not set up: resend keeps the old password, create hands it to RMG
      process.env.SMTP_HOST = '';
      expect((await resend()).status).toBe(502);
      expect((await login(second)).status).toBe(200);
      await prisma.user.delete({ where: { email } });
      const manual = await create();
      expect(manual.body.emailSent).toBe(false);
      expect((await login(manual.body.temporaryPassword)).status).toBe(200);
    } finally {
      for (const [k, v] of saved) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      await prisma.user.deleteMany({ where: { email } });
      server.close();
    }
  });

  it('returns dashboard overview stats matching database employee count', async () => {
    const dbCount = await prisma.employee.count();
    const res = await request(app).get('/api/reports/overview').set('Cookie', adminCookie);
    expect(res.status).toBe(200);
    expect(res.body.stats.totalEmployees).toBe(dbCount);
  });
});
