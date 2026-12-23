import { PrismaClient, AvailabilityStatus, AllocationStatus, InterviewStatus, InterviewResult, ProficiencyLevel, SkillCategory } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const admin = await prisma.user.findFirst({ where: { userType: 'ADMIN_RMG' } });
  if (!admin) throw new Error('Admin user not found');

  const openings = await prisma.projectOpening.findMany();
  const findOpening = (name: string) => openings.find((o) => o.projectName === name);

  const swOpening = findOpening('Southwest Airlines');
  const pwcOpening = findOpening('PwC');
  const aaaOpening = findOpening('AAA');
  const neptuneOpening = findOpening('Neptune');

  const newEmployees = [
    {
      employeeCode: 'DUMMY007',
      fullName: 'Vikram Rao',
      email: 'vikram.rao@qualizeal.com',
      phone: '+91 98490 11207',
      designation: 'Senior Backend Engineer',
      department: 'AICoE',
      tier: 'Tier 2',
      domain: 'Backend & Cloud',
      location: 'Hyderabad',
      totalExperienceYrs: 6.5,
      summary: 'Backend engineer specializing in Node.js, PostgreSQL, and AWS microservices for high-throughput enterprise platforms.',
      previousProjectName: 'CloudPay Core',
      previousManagerName: 'Ramana Lanka',
      status: AvailabilityStatus.ALLOCATED,
      allocateTo: swOpening,
      skills: ['Node.js', 'TypeScript', 'PostgreSQL', 'AWS', 'Docker'],
      projectExp: {
        projectName: 'CloudPay Core',
        clientName: 'FinServe',
        role: 'Backend Engineer',
        description: 'Built payment reconciliation APIs and event-driven settlement pipelines handling 50k+ daily transactions.',
        technologies: 'Node.js, TypeScript, PostgreSQL, AWS SQS',
      },
    },
    {
      employeeCode: 'DUMMY008',
      fullName: 'Divya Krishnan',
      email: 'divya.krishnan@qualizeal.com',
      phone: '+91 98490 11208',
      designation: 'Java Microservices Developer',
      department: 'AICoE',
      tier: 'Tier 2',
      domain: 'Enterprise Java & APIs',
      location: 'Bengaluru',
      totalExperienceYrs: 5.0,
      summary: 'Java Spring Boot developer experienced in distributed microservices, Kafka messaging, and enterprise audit systems.',
      previousProjectName: 'AuditTrack',
      previousManagerName: 'Sharath Kumar Vidiyala',
      status: AvailabilityStatus.ALLOCATED,
      allocateTo: pwcOpening,
      skills: ['Java', 'Spring Boot', 'Microservices', 'Kafka', 'Oracle SQL'],
      projectExp: {
        projectName: 'AuditTrack',
        clientName: 'Global Assurance',
        role: 'Java Developer',
        description: 'Developed compliance reporting microservices and automated data validation workflows.',
        technologies: 'Java 17, Spring Boot, Kafka, PostgreSQL',
      },
    },
    {
      employeeCode: 'DUMMY009',
      fullName: 'Arjun Menon',
      email: 'arjun.menon@qualizeal.com',
      phone: '+91 98490 11209',
      designation: 'QA Automation Engineer',
      department: 'AICoE',
      tier: 'Tier 3',
      domain: 'Quality Engineering',
      location: 'Hyderabad',
      totalExperienceYrs: 4.0,
      summary: 'Automation engineer skilled in Playwright, Selenium, and API test suites integrated into CI/CD pipelines.',
      previousProjectName: 'InsurePortal QA',
      previousManagerName: 'Janardhan Antharam',
      status: AvailabilityStatus.IN_INTERVIEW,
      interviewFor: aaaOpening,
      interviewRequirements: 'Playwright, Selenium, API automation, CI/CD test integration',
      skills: ['Playwright', 'Selenium', 'TypeScript', 'Postman', 'Jenkins'],
      projectExp: {
        projectName: 'InsurePortal QA',
        clientName: 'Metro Insurance',
        role: 'QA Automation Engineer',
        description: 'Automated end-to-end regression suites across web and REST APIs, reducing release sign-off time by 45%.',
        technologies: 'Playwright, TypeScript, Postman, GitHub Actions',
      },
    },
    {
      employeeCode: 'DUMMY010',
      fullName: 'Priya Deshmukh',
      email: 'priya.deshmukh@qualizeal.com',
      phone: '+91 98490 11210',
      designation: 'UI / UX Designer',
      department: 'AICoE',
      tier: 'Tier 3',
      domain: 'Product Design',
      location: 'Pune',
      totalExperienceYrs: 4.5,
      summary: 'Product designer focused on design systems, interactive prototypes, and accessible enterprise web applications.',
      previousProjectName: 'DesignHub Portal',
      previousManagerName: 'Siva Manohar Reddy Kesu',
      status: AvailabilityStatus.IN_INTERVIEW,
      interviewFor: neptuneOpening,
      interviewRequirements: 'Figma design systems, prototyping, responsive web UX',
      skills: ['Figma', 'Design Systems', 'Prototyping', 'Wireframing', 'Accessibility'],
      projectExp: {
        projectName: 'DesignHub Portal',
        clientName: 'RetailOps',
        role: 'UI/UX Designer',
        description: 'Created a reusable component library and redesigned analytics dashboards for operations teams.',
        technologies: 'Figma, FigJam, Storybook, CSS',
      },
    },
    {
      employeeCode: 'DUMMY011',
      fullName: 'Siddharth Joshi',
      email: 'siddharth.joshi@qualizeal.com',
      phone: '+91 98490 11211',
      designation: 'Full Stack Developer',
      department: 'AICoE',
      tier: 'Tier 2',
      domain: 'Full Stack Web',
      location: 'Hyderabad',
      totalExperienceYrs: 5.5,
      summary: 'Full stack engineer building React and Node.js applications with clean APIs and responsive interfaces.',
      previousProjectName: 'OpsConsole',
      previousManagerName: 'Ramana Lanka',
      status: AvailabilityStatus.AVAILABLE,
      skills: ['React', 'TypeScript', 'Node.js', 'Tailwind CSS', 'PostgreSQL'],
      projectExp: {
        projectName: 'OpsConsole',
        clientName: 'LogiTech Global',
        role: 'Full Stack Developer',
        description: 'Delivered real-time shipment tracking dashboards and role-based admin portals.',
        technologies: 'React, TypeScript, Express, PostgreSQL',
      },
    },
    {
      employeeCode: 'DUMMY012',
      fullName: 'Neha Kulkarni',
      email: 'neha.kulkarni@qualizeal.com',
      phone: '+91 98490 11212',
      designation: 'Data & AI Engineer',
      department: 'AICoE',
      tier: 'Tier 2',
      domain: 'Data Engineering & AI',
      location: 'Bengaluru',
      totalExperienceYrs: 4.5,
      summary: 'Data and AI engineer working on Python ETL pipelines, vector search, and LLM evaluation workflows.',
      previousProjectName: 'InsightRAG',
      previousManagerName: 'Sameer',
      status: AvailabilityStatus.AVAILABLE,
      skills: ['Python', 'LangChain', 'SQL', 'FastAPI', 'Azure AI'],
      projectExp: {
        projectName: 'InsightRAG',
        clientName: 'HealthMetrics',
        role: 'AI Engineer',
        description: 'Built document ingestion pipelines and RAG search services for clinical knowledge bases.',
        technologies: 'Python, LangChain, FastAPI, pgvector',
      },
    },
  ];

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(11, 0, 0, 0);

  const oneYearLater = new Date();
  oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);

  for (const [idx, item] of newEmployees.entries()) {
    const existing = await prisma.employee.findUnique({ where: { employeeCode: item.employeeCode } });
    if (existing) {
      console.log(`Skipping ${item.employeeCode} (already exists)`);
      continue;
    }

    const emp = await prisma.employee.create({
      data: {
        employeeCode: item.employeeCode,
        fullName: item.fullName,
        email: item.email,
        phoneNumber: item.phone,
        designation: item.designation,
        department: item.department,
        tier: item.tier,
        domain: item.domain,
        location: item.location,
        joiningDate: new Date('2025-01-15'),
        totalExperienceYears: item.totalExperienceYrs,
        professionalSummary: item.summary,
        previousProjectName: item.previousProjectName,
        previousManagerName: item.previousManagerName,
        currentProjectName: item.allocateTo ? item.allocateTo.projectName : null,
        currentManagerName: item.allocateTo ? item.allocateTo.leadName : null,
        skills: {
          create: item.skills.map((name) => ({
            skillName: name,
            category: SkillCategory.OTHER,
            proficiency: ProficiencyLevel.ADVANCED,
            isPrimary: true,
          })),
        },
        projects: {
          create: [
            {
              projectName: item.projectExp.projectName,
              clientName: item.projectExp.clientName,
              role: item.projectExp.role,
              startDate: new Date('2025-02-01'),
              endDate: new Date('2026-06-30'),
              description: item.projectExp.description,
              technologies: item.projectExp.technologies.split(', '),
            },
          ],
        },
        availability: {
          create: {
            status: item.status,
            totalAllocationPct: item.status === AvailabilityStatus.ALLOCATED ? 100 : 0,
            benchStartDate: item.status === AvailabilityStatus.AVAILABLE ? new Date() : null,
            updatedById: admin.id,
          },
        },
      },
    });

    if (item.allocateTo) {
      await prisma.projectAllocation.create({
        data: {
          projectOpeningId: item.allocateTo.id,
          employeeId: emp.id,
          projectName: item.allocateTo.projectName,
          clientName: item.allocateTo.projectName,
          reportingManager: item.allocateTo.leadName,
          role: item.allocateTo.roleTitle,
          allocationPct: 100,
          startDate: new Date(),
          expectedEndDate: oneYearLater,
          status: AllocationStatus.ACTIVE,
          createdById: admin.id,
        },
      });
      if (item.allocateTo.availableSeats > 0) {
        const nextSeats = item.allocateTo.availableSeats - 1;
        await prisma.projectOpening.update({
          where: { id: item.allocateTo.id },
          data: {
            availableSeats: nextSeats,
            status: nextSeats === 0 ? 'FILLED' : 'OPEN',
          },
        });
      }
    }

    if (item.interviewFor) {
      const interviewTime = new Date(tomorrow.getTime() + idx * 60 * 60 * 1000);
      await prisma.interview.create({
        data: {
          projectOpeningId: item.interviewFor.id,
          employeeId: emp.id,
          clientName: item.interviewFor.projectName,
          projectOrOpportunity: item.interviewFor.projectName,
          interviewDate: interviewTime,
          roundName: 'Interview',
          status: InterviewStatus.SCHEDULED,
          result: InterviewResult.PENDING,
          sharedFeedback: item.interviewRequirements ?? null,
          isStatusShared: true,
          createdById: admin.id,
          updatedById: admin.id,
        },
      });
    }

    console.log(`Added ${item.employeeCode} - ${item.fullName} (${item.status})`);
  }

  const counts = await prisma.employeeAvailability.groupBy({
    by: ['status'],
    _count: { _all: true },
  });
  console.log('Current availability counts:', counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
