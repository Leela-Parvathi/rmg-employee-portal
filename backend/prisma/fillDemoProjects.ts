import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const data = [
  {
    code: 'DUMMY001',
    phone: '+91-9848011001',
    summary:
      'Backend Python developer with 2 years of experience building FastAPI microservices, REST APIs, and AI-driven quality engineering tools.',
    projects: [
      {
        projectName: 'ValidAite',
        role: 'Backend Developer',
        startDate: new Date('2025-04-01'),
        endDate: new Date('2026-11-01'),
        technologies: [
          'primary:Python',
          'primary:FastAPI',
          'primary:REST APIs',
          'secondary:SQL',
          'secondary:Docker',
        ],
        description:
          'Built RESTful APIs and automated test-validation pipelines for AI quality engineering workflows, improving report generation speed by 40%.',
      },
      {
        projectName: 'Internal API Telemetry Suite',
        role: 'Associate Software Engineer',
        startDate: new Date('2024-06-01'),
        endDate: new Date('2025-03-01'),
        technologies: ['primary:Python', 'primary:SQL', 'secondary:PostgreSQL', 'secondary:Git'],
        description:
          'Developed backend data ingestion scripts and SQL analytics queries to monitor service latency and API reliability.',
      },
    ],
  },
  {
    code: 'DUMMY002',
    phone: '+91-9848011002',
    summary:
      'AI Engineer with 3 years of experience designing Generative AI applications, RAG architectures, and LangChain agent workflows for enterprise domains.',
    projects: [
      {
        projectName: 'NexaAI',
        role: 'Generative AI Engineer',
        startDate: new Date('2025-01-01'),
        endDate: new Date('2026-11-01'),
        technologies: [
          'primary:Generative AI',
          'primary:RAG',
          'primary:LangChain',
          'secondary:Python',
          'secondary:Vector DB',
        ],
        description:
          'Architected multi-document RAG pipelines and agentic assistants for enterprise insurance policy retrieval and claims summarization.',
      },
      {
        projectName: 'PolicyDoc Intelligent Search',
        role: 'Python / AI Developer',
        startDate: new Date('2023-09-01'),
        endDate: new Date('2024-12-01'),
        technologies: [
          'primary:Python',
          'primary:LangChain',
          'secondary:FastAPI',
          'secondary:OpenAI API',
        ],
        description:
          'Built semantic search and automated document classification endpoints that reduced manual policy review effort by 55%.',
      },
    ],
  },
  {
    code: 'DUMMY003',
    phone: '+91-9848011003',
    summary:
      'QA Automation Engineer with 2.5 years of experience in AI testing, API test automation, and Playwright end-to-end frameworks across banking and fintech.',
    projects: [
      {
        projectName: 'Agentic QMentisAI',
        role: 'QA Automation Engineer',
        startDate: new Date('2025-02-01'),
        endDate: new Date('2026-11-01'),
        technologies: [
          'primary:AI Testing',
          'primary:Playwright',
          'primary:API Testing',
          'secondary:TypeScript',
          'secondary:CI/CD',
        ],
        description:
          'Designed end-to-end Playwright and API regression suites for autonomous AI testing agents, cutting release verification time in half.',
      },
      {
        projectName: 'FinCore Payments QA',
        role: 'Test Engineer',
        startDate: new Date('2024-03-01'),
        endDate: new Date('2025-01-01'),
        technologies: [
          'primary:API Testing',
          'primary:Playwright',
          'secondary:Postman',
          'secondary:SQL',
        ],
        description:
          'Automated transaction validation, webhook verification, and cross-browser UI tests for core banking payment modules.',
      },
    ],
  },
  {
    code: 'DUMMY004',
    phone: '+91-9848011004',
    summary:
      'Senior Java Backend Engineer with 4 years of experience building scalable Spring Boot microservices and relational data platforms for healthcare and SaaS.',
    projects: [
      {
        projectName: 'QZTrace',
        role: 'Senior Java Developer',
        startDate: new Date('2024-08-01'),
        endDate: new Date('2026-11-01'),
        technologies: [
          'primary:Java',
          'primary:Spring Boot',
          'primary:Microservices',
          'secondary:SQL',
          'secondary:Kafka',
        ],
        description:
          'Led development of distributed traceability microservices and audit APIs handling high-volume compliance events.',
      },
      {
        projectName: 'HealthSync Patient Portal',
        role: 'Java Backend Developer',
        startDate: new Date('2022-10-01'),
        endDate: new Date('2024-07-01'),
        technologies: [
          'primary:Java',
          'primary:Spring Boot',
          'primary:SQL',
          'secondary:PostgreSQL',
          'secondary:Docker',
        ],
        description:
          'Implemented appointment scheduling, EHR integration services, and role-based access controls for a multi-tenant healthcare SaaS platform.',
      },
    ],
  },
  {
    code: 'DUMMY005',
    phone: '+91-9848011005',
    summary:
      'Product & UI/UX Designer with 3.5 years of experience crafting enterprise SaaS dashboards, interactive prototypes, and scalable Figma design systems.',
    projects: [
      {
        projectName: 'ValidAite',
        role: 'UI / UX Designer',
        startDate: new Date('2024-11-01'),
        endDate: new Date('2026-11-01'),
        technologies: [
          'primary:UI/UX Design',
          'primary:Figma',
          'primary:Prototyping',
          'secondary:Wireframing',
          'secondary:Design Systems',
        ],
        description:
          'Redesigned the AI test analytics dashboard and created a reusable Figma component library used across all engineering modules.',
      },
      {
        projectName: 'CloudOps Self-Service Console',
        role: 'Product Designer',
        startDate: new Date('2023-04-01'),
        endDate: new Date('2024-10-01'),
        technologies: [
          'primary:Figma',
          'primary:Wireframing',
          'primary:Prototyping',
          'secondary:User Research',
          'secondary:Usability Testing',
        ],
        description:
          'Conducted user interviews, created low-to-high fidelity wireframes, and delivered interactive prototypes for enterprise SaaS onboarding flows.',
      },
    ],
  },
];

async function main() {
  for (const item of data) {
    const emp = await prisma.employee.findUnique({ where: { employeeCode: item.code } });
    if (!emp) continue;
    await prisma.employee.update({
      where: { id: emp.id },
      data: {
        phoneNumber: item.phone,
        professionalSummary: item.summary,
        lastProfileUpdatedAt: new Date(),
      },
    });
    await prisma.employeeProject.deleteMany({ where: { employeeId: emp.id } });
    await prisma.employeeProject.createMany({
      data: item.projects.map((p) => ({ ...p, employeeId: emp.id, isOngoing: false })),
    });
    console.log(`Updated ${item.code} (${emp.fullName}) -> ${item.projects.length} projects`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
