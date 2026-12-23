import 'dotenv/config';
import bcrypt from 'bcrypt';
import { randomInt } from 'crypto';
import {
  AccountStatus,
  AvailabilityStatus,
  PrismaClient,
  ProficiencyLevel,
  SkillCategory,
  UserType,
} from '@prisma/client';
import { sendLoginDetails } from '../src/services/emailService';

const prisma = new PrismaClient();

const PASSWORD_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
function generatePassword(): string {
  return Array.from({ length: 12 }, () => PASSWORD_CHARS[randomInt(PASSWORD_CHARS.length)]).join('');
}

async function main() {
  console.log('1. Wiping existing demo data...');
  await prisma.auditLog.deleteMany();
  await prisma.interview.deleteMany();
  await prisma.projectAllocation.deleteMany();
  await prisma.projectOpening.deleteMany();
  await prisma.employeeDocument.deleteMany();
  await prisma.employeeProject.deleteMany();
  await prisma.employeeSkill.deleteMany();
  await prisma.employeeAvailability.deleteMany();
  await prisma.user.deleteMany();
  await prisma.employee.deleteMany();

  console.log('2. Creating RMG Admin account...');
  const adminPasswordHash = await bcrypt.hash('Admin@123', 10);
  const adminUser = await prisma.user.create({
    data: {
      email: 'rmg.admin@company.com',
      passwordHash: adminPasswordHash,
      userType: UserType.ADMIN_RMG,
      accountStatus: AccountStatus.ACTIVE,
      isLoginEnabled: true,
      employeeId: null,
    },
  });

  console.log('3. Adding 5 meaningful projects to Project Directory...');
  const projectOpenings = [
    {
      projectName: 'Southwest Airlines',
      leadName: 'Ramana Lanka',
      roleTitle: 'Backend Developer',
      workCategory: 'Developer',
      availableSeats: 3,
      requiredSkills: ['Python', 'FastAPI', 'REST APIs', 'PostgreSQL'],
      description: 'Build and maintain high-throughput flight operations and booking APIs.',
      status: 'OPEN',
    },
    {
      projectName: 'PwC',
      leadName: 'Sharath Kumar Vidiyala',
      roleTitle: 'Java Microservices Engineer',
      workCategory: 'Developer',
      availableSeats: 2,
      requiredSkills: ['Java', 'Spring Boot', 'Microservices', 'SQL'],
      description: 'Develop enterprise audit and compliance microservices for global financial workflows.',
      status: 'OPEN',
    },
    {
      projectName: 'AAA',
      leadName: 'Janardhan Antharam',
      roleTitle: 'QA Automation Engineer',
      workCategory: 'Testing',
      availableSeats: 2,
      requiredSkills: ['Playwright', 'API Testing', 'AI Testing', 'TypeScript'],
      description: 'Automate end-to-end regression and API test suites for roadside assistance and insurance platforms.',
      status: 'OPEN',
    },
    {
      projectName: 'Neptune',
      leadName: 'Siva Manohar Reddy Kesu',
      roleTitle: 'UI / UX Designer',
      workCategory: 'UI / UX Designer',
      availableSeats: 2,
      requiredSkills: ['Figma', 'UI/UX Design', 'Wireframing', 'Prototyping'],
      description: 'Design intuitive enterprise dashboards and design systems for analytics workflows.',
      status: 'OPEN',
    },
    {
      projectName: 'NexaAI',
      leadName: 'Sameer',
      roleTitle: 'Generative AI Engineer',
      workCategory: 'Developer',
      availableSeats: 3,
      requiredSkills: ['Generative AI', 'RAG', 'LangChain', 'Python'],
      description: 'Build agentic RAG pipelines, LLM evaluation workflows, and enterprise AI assistants.',
      status: 'OPEN',
    },
  ];

  for (const p of projectOpenings) {
    await prisma.projectOpening.create({
      data: { ...p, createdById: adminUser.id },
    });
  }

  console.log('4. Creating 5 employees from AICoE_Dummy_5_Employees.xlsx and sending login emails...');
  const employees = [
    {
      employeeCode: 'DUMMY001',
      fullName: 'Ananya Reddy',
      email: 'parvathi.banda+11@qualizeal.com',
      previousManagerName: 'Ramana Lanka',
      designation: 'Software Engineer',
      workCategory: 'Developer',
      tier: 'Tier 1',
      previousProjectName: 'ValidAite',
      skills: ['Python', 'FastAPI', 'REST APIs', 'SQL'],
      domain: 'Quality Engineering, AI Testing',
      totalExperienceYears: 2,
    },
    {
      employeeCode: 'DUMMY002',
      fullName: 'Karthik Sharma',
      email: 'parvathi.banda+12@qualizeal.com',
      previousManagerName: 'Sameer',
      designation: 'AI Engineer',
      workCategory: 'Developer',
      tier: 'Tier 1',
      previousProjectName: 'NexaAI',
      skills: ['Generative AI', 'RAG', 'LangChain', 'Python'],
      domain: 'Enterprise AI, Insurance',
      totalExperienceYears: 3,
    },
    {
      employeeCode: 'DUMMY003',
      fullName: 'Meera Nair',
      email: 'parvathi.banda+13@qualizeal.com',
      previousManagerName: 'Janardhan Antharam',
      designation: 'QA Engineer',
      workCategory: 'Testing',
      tier: 'Tier 1',
      previousProjectName: 'Agentic QMentisAI',
      skills: ['AI Testing', 'API Testing', 'Playwright'],
      domain: 'Banking, Fintech',
      totalExperienceYears: 2.5,
    },
    {
      employeeCode: 'DUMMY004',
      fullName: 'Rohit Verma',
      email: 'parvathi.banda+14@qualizeal.com',
      previousManagerName: 'Sharath Kumar Vidiyala',
      designation: 'Senior Software Engineer',
      workCategory: 'Developer',
      tier: 'Tier 2',
      previousProjectName: 'QZTrace',
      skills: ['Java', 'Spring Boot', 'Microservices', 'SQL'],
      domain: 'Healthcare, SaaS',
      totalExperienceYears: 4,
    },
    {
      employeeCode: 'DUMMY005',
      fullName: 'Sneha Patel',
      email: 'parvathi.banda+15@qualizeal.com',
      previousManagerName: 'Siva Manohar Reddy Kesu',
      designation: 'UI / UX Designer',
      workCategory: 'UI / UX Designer',
      tier: 'Tier 2',
      previousProjectName: 'ValidAite',
      skills: ['UI/UX Design', 'Figma', 'Wireframing', 'Prototyping'],
      domain: 'Product Design, Enterprise SaaS',
      totalExperienceYears: 3.5,
    },
  ];

  for (const e of employees) {
    const emp = await prisma.employee.create({
      data: {
        employeeCode: e.employeeCode,
        fullName: e.fullName,
        email: e.email,
        designation: e.designation,
        department: 'AICoE',
        tier: e.tier,
        workCategory: e.workCategory,
        joiningDate: new Date('2025-01-15'),
        totalExperienceYears: e.totalExperienceYears,
        previousProjectName: e.previousProjectName,
        previousManagerName: e.previousManagerName,
        domain: e.domain,
        availability: {
          create: {
            status: AvailabilityStatus.AVAILABLE,
            totalAllocationPct: 0,
            benchStartDate: new Date(),
            updatedById: adminUser.id,
          },
        },
        skills: {
          create: e.skills.map((skillName) => ({
            skillName,
            category: SkillCategory.OTHER,
            experienceYears: 0,
            proficiency: ProficiencyLevel.INTERMEDIATE,
            isPrimary: true,
            lastUsedYear: 2026,
          })),
        },
      },
    });

    const password = generatePassword();
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.create({
      data: {
        email: e.email,
        passwordHash,
        userType: UserType.EMPLOYEE,
        accountStatus: AccountStatus.ACTIVE,
        isLoginEnabled: true,
        employeeId: emp.id,
      },
    });

    try {
      await sendLoginDetails({ to: e.email, name: e.fullName, password });
      console.log(`  [EMAIL SENT] ${e.employeeCode} ${e.fullName} <${e.email}>`);
    } catch (err) {
      console.error(
        `  [EMAIL FAILED] ${e.employeeCode} ${e.fullName} <${e.email}>:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  console.log('Done! Demo reset complete.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
