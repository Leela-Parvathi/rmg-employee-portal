import bcrypt from 'bcrypt';
import {
  AccountStatus,
  AllocationStatus,
  AvailabilityStatus,
  InterviewResult,
  InterviewStatus,
  PrismaClient,
  ProficiencyLevel,
  SkillCategory,
  UserType,
} from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding RMG Employee Resource Portal database...');

  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  const empPasswordHash = await bcrypt.hash('Employee@123', 10);

  // 1. Manual Admin/RMG account (employeeId is NULL)
  const adminUser = await prisma.user.upsert({
    where: { email: 'rmg.admin@company.com' },
    update: {
      passwordHash: adminPasswordHash,
      userType: UserType.ADMIN_RMG,
      accountStatus: AccountStatus.ACTIVE,
      isLoginEnabled: true,
    },
    create: {
      email: 'rmg.admin@company.com',
      passwordHash: adminPasswordHash,
      userType: UserType.ADMIN_RMG,
      accountStatus: AccountStatus.ACTIVE,
      isLoginEnabled: true,
      employeeId: null,
    },
  });

  const now = new Date();
  const daysFromNow = (d: number) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);
  const daysAgo = (d: number) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);

  const sampleEmployees = [
    {
      employeeCode: 'EMP001',
      fullName: 'Aarav Sharma',
      email: 'aarav.sharma@company.com',
      phoneNumber: '+91-9876543210',
      designation: 'Senior Software Engineer',
      department: 'Engineering',
      location: 'Hyderabad',
      joiningDate: new Date('2022-06-15'),
      totalExperienceYears: 4.5,
      professionalSummary:
        'Python and Backend Engineer with 4.5 years of experience building scalable REST APIs, FastAPI services, and Generative AI workflows.',
      educationSummary: 'B.Tech in Computer Science, JNTU Hyderabad (2021)',
      status: AvailabilityStatus.AVAILABLE,
      totalAllocationPct: 0,
      benchStartDate: daysAgo(12),
      skills: [
        { skillName: 'Python', category: SkillCategory.PROGRAMMING_LANGUAGE, experienceYears: 4.5, proficiency: ProficiencyLevel.EXPERT, isPrimary: true, lastUsedYear: 2026 },
        { skillName: 'FastAPI', category: SkillCategory.BACKEND, experienceYears: 3.0, proficiency: ProficiencyLevel.ADVANCED, isPrimary: true, lastUsedYear: 2026 },
        { skillName: 'PostgreSQL', category: SkillCategory.DATABASE, experienceYears: 4.0, proficiency: ProficiencyLevel.ADVANCED, isPrimary: false, lastUsedYear: 2026 },
      ],
      createLogin: true,
      loginEnabled: true,
    },
    {
      employeeCode: 'EMP002',
      fullName: 'Priya Nair',
      email: 'priya.nair@company.com',
      phoneNumber: '+91-9876543211',
      designation: 'Full Stack Developer',
      department: 'Engineering',
      location: 'Bengaluru',
      joiningDate: new Date('2021-03-10'),
      totalExperienceYears: 5.5,
      professionalSummary:
        'Full Stack Engineer specializing in React, TypeScript, Node.js, and cloud-native web applications.',
      educationSummary: 'B.E. in Information Science, VTU (2020)',
      status: AvailabilityStatus.ALLOCATED,
      totalAllocationPct: 100,
      expectedReleaseDate: daysFromNow(10),
      skills: [
        { skillName: 'React', category: SkillCategory.FRONTEND, experienceYears: 5.0, proficiency: ProficiencyLevel.EXPERT, isPrimary: true, lastUsedYear: 2026 },
        { skillName: 'TypeScript', category: SkillCategory.PROGRAMMING_LANGUAGE, experienceYears: 4.5, proficiency: ProficiencyLevel.ADVANCED, isPrimary: true, lastUsedYear: 2026 },
        { skillName: 'Node.js', category: SkillCategory.BACKEND, experienceYears: 4.0, proficiency: ProficiencyLevel.ADVANCED, isPrimary: false, lastUsedYear: 2026 },
      ],
      allocation: {
        projectName: 'Project Alpha',
        clientName: 'FinServe Corp',
        role: 'Lead Frontend Developer',
        allocationPct: 100,
        startDate: daysAgo(90),
        expectedEndDate: daysFromNow(10),
        reportingManager: 'Vikram Rao',
      },
      createLogin: true,
      loginEnabled: true,
    },
    {
      employeeCode: 'EMP003',
      fullName: 'Rohan Verma',
      email: 'rohan.verma@company.com',
      phoneNumber: '+91-9876543212',
      designation: 'Cloud DevOps Engineer',
      department: 'Cloud & Infrastructure',
      location: 'Hyderabad',
      joiningDate: new Date('2020-08-01'),
      totalExperienceYears: 6.5,
      professionalSummary:
        'DevOps Engineer experienced in AWS, Kubernetes, Terraform, and CI/CD automation.',
      educationSummary: 'B.Tech in ECE, NIT Warangal (2019)',
      status: AvailabilityStatus.ALLOCATED,
      totalAllocationPct: 50,
      expectedReleaseDate: daysFromNow(22),
      skills: [
        { skillName: 'AWS', category: SkillCategory.CLOUD, experienceYears: 5.0, proficiency: ProficiencyLevel.EXPERT, isPrimary: true, lastUsedYear: 2026 },
        { skillName: 'Kubernetes', category: SkillCategory.DEVOPS_CICD, experienceYears: 4.0, proficiency: ProficiencyLevel.ADVANCED, isPrimary: true, lastUsedYear: 2026 },
      ],
      allocation: {
        projectName: 'Project Beta',
        clientName: 'HealthPlus',
        role: 'DevOps Consultant',
        allocationPct: 50,
        startDate: daysAgo(45),
        expectedEndDate: daysFromNow(22),
        reportingManager: 'Meera Iyer',
      },
      createLogin: true,
      loginEnabled: false, // Login disabled by RMG
    },
    {
      employeeCode: 'EMP004',
      fullName: 'Sneha Reddy',
      email: 'sneha.reddy@company.com',
      phoneNumber: '+91-9876543213',
      designation: 'Java Developer',
      department: 'Engineering',
      location: 'Pune',
      joiningDate: new Date('2023-01-15'),
      totalExperienceYears: 3.0,
      professionalSummary:
        'Java and Spring Boot developer with experience in microservices and relational databases.',
      educationSummary: 'B.Tech in CSE, Pune University (2023)',
      status: AvailabilityStatus.IN_INTERVIEW,
      totalAllocationPct: 0,
      benchStartDate: daysAgo(6),
      skills: [
        { skillName: 'Java', category: SkillCategory.PROGRAMMING_LANGUAGE, experienceYears: 3.0, proficiency: ProficiencyLevel.ADVANCED, isPrimary: true, lastUsedYear: 2026 },
        { skillName: 'Spring Boot', category: SkillCategory.BACKEND, experienceYears: 2.5, proficiency: ProficiencyLevel.ADVANCED, isPrimary: true, lastUsedYear: 2026 },
      ],
      interview: {
        clientName: 'RetailMax',
        projectOrOpportunity: 'Order Fulfillment Platform',
        interviewDate: daysFromNow(2),
        roundName: 'Technical Round 1',
        status: InterviewStatus.SCHEDULED,
        result: InterviewResult.PENDING,
        internalFeedback: 'Strong Java fundamentals, preparing for client round.',
        sharedFeedback: 'Scheduled for Technical Round 1 with RetailMax.',
        isStatusShared: true,
      },
      createLogin: true,
      loginEnabled: true,
    },
    {
      employeeCode: 'EMP005',
      fullName: 'Karthik Menon',
      email: 'karthik.menon@company.com',
      phoneNumber: null,
      designation: 'QA Automation Engineer',
      department: 'Quality Engineering',
      location: 'Chennai',
      joiningDate: new Date('2024-02-01'),
      totalExperienceYears: 2.0,
      professionalSummary: null,
      educationSummary: null,
      status: AvailabilityStatus.AVAILABLE,
      totalAllocationPct: 0,
      skills: [
        { skillName: 'Playwright', category: SkillCategory.TESTING, experienceYears: 2.0, proficiency: ProficiencyLevel.INTERMEDIATE, isPrimary: true, lastUsedYear: 2026 },
      ],
      createLogin: false, // Employee in DB without login account yet
      loginEnabled: false,
    },
  ];

  for (const empData of sampleEmployees) {
    const emp = await prisma.employee.upsert({
      where: { employeeCode: empData.employeeCode },
      update: {},
      create: {
        employeeCode: empData.employeeCode,
        fullName: empData.fullName,
        email: empData.email,
        phoneNumber: empData.phoneNumber,
        designation: empData.designation,
        department: empData.department,
        location: empData.location,
        joiningDate: empData.joiningDate,
        totalExperienceYears: empData.totalExperienceYears,
        professionalSummary: empData.professionalSummary,
        educationSummary: empData.educationSummary,
      },
    });

    await prisma.employeeAvailability.upsert({
      where: { employeeId: emp.id },
      update: {},
      create: {
        employeeId: emp.id,
        status: empData.status,
        totalAllocationPct: empData.totalAllocationPct,
        expectedReleaseDate: empData.expectedReleaseDate ?? null,
        benchStartDate: empData.benchStartDate ?? null,
        updatedById: adminUser.id,
      },
    });

    const existingSkills = await prisma.employeeSkill.count({ where: { employeeId: emp.id } });
    if (existingSkills === 0) {
      await prisma.employeeSkill.createMany({
        data: empData.skills.map((s) => ({ ...s, employeeId: emp.id })),
      });
    }

    if (empData.allocation) {
      const existingAlloc = await prisma.projectAllocation.count({ where: { employeeId: emp.id } });
      if (existingAlloc === 0) {
        await prisma.projectAllocation.create({
          data: {
            employeeId: emp.id,
            ...empData.allocation,
            status: AllocationStatus.ACTIVE,
            createdById: adminUser.id,
          },
        });
      }
    }

    if (empData.interview) {
      const existingInt = await prisma.interview.count({ where: { employeeId: emp.id } });
      if (existingInt === 0) {
        await prisma.interview.create({
          data: {
            employeeId: emp.id,
            ...empData.interview,
            createdById: adminUser.id,
            updatedById: adminUser.id,
          },
        });
      }
    }

    if (empData.createLogin) {
      await prisma.user.upsert({
        where: { email: empData.email },
        update: {},
        create: {
          email: empData.email,
          passwordHash: empPasswordHash,
          userType: UserType.EMPLOYEE,
          accountStatus: AccountStatus.ACTIVE,
          isLoginEnabled: empData.loginEnabled,
          employeeId: emp.id,
        },
      });
    }
  }

  console.log('Seed completed successfully.');
  console.log('Admin login: rmg.admin@company.com / Admin@123');
  console.log('Sample Employee login: aarav.sharma@company.com / Employee@123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
