import { z } from 'zod';
import {
  AccountStatus,
  AvailabilityStatus,
  InterviewResult,
  InterviewStatus,
  ProficiencyLevel,
  SkillCategory,
  UserType,
} from '@prisma/client';

export const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const createUserSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  userType: z.nativeEnum(UserType),
  fullName: z.string().trim().min(1).max(120).optional(),
  employeeCode: z.string().trim().min(1).max(30).optional(),
  tier: z.string().trim().min(1).max(50).optional(),
  employeeId: z.string().min(1).nullable().optional(),
  accountStatus: z.nativeEnum(AccountStatus).optional().default(AccountStatus.ACTIVE),
  isLoginEnabled: z.boolean().optional().default(true),
});

export const updateUserSchema = z.object({
  email: z.string().email().optional(),
  password: z.string().min(6).optional(),
  userType: z.nativeEnum(UserType).optional(),
  accountStatus: z.nativeEnum(AccountStatus).optional(),
  isLoginEnabled: z.boolean().optional(),
});

// Strict allowlist for EMPLOYEE self-edit
export const employeeSelfUpdateSchema = z
  .object({
    designation: z.string().min(1).max(100).optional(),
    phoneNumber: z.string().max(30).nullable().optional(),
    workCategory: z.enum(['Developer', 'Testing', 'UI / UX Designer', 'DevOps']).optional(),
    totalExperienceYears: z.number().min(0).max(60).optional(),
    previousProjectName: z.string().max(150).nullable().optional(),
    previousManagerName: z.string().max(120).nullable().optional(),
    currentProjectName: z.string().max(150).nullable().optional(),
    currentManagerName: z.string().max(120).nullable().optional(),
    domain: z.string().trim().max(100).nullable().optional(),
    professionalSummary: z.string().max(4000).nullable().optional(),
    educationSummary: z.string().max(2000).nullable().optional(),
  })
  .strict();

// Full update for ADMIN_RMG
export const adminEmployeeCreateSchema = z.object({
  employeeCode: z.string().min(2).max(30),
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  phoneNumber: z.string().max(30).nullable().optional(),
  designation: z.string().min(1).max(100),
  department: z.string().min(1).max(100),
  tier: z.string().trim().max(50).nullable().optional(),
  workCategory: z.enum(['Developer', 'Testing', 'UI / UX Designer', 'DevOps']).default('Developer'),
  location: z.string().max(100).nullable().optional(),
  joiningDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid joiningDate'),
  totalExperienceYears: z.number().min(0).max(60).default(0),
  previousProjectName: z.string().max(150).nullable().optional(),
  previousManagerName: z.string().max(120).nullable().optional(),
  currentProjectName: z.string().max(150).nullable().optional(),
  currentManagerName: z.string().max(120).nullable().optional(),
  domain: z.string().trim().max(100).nullable().optional(),
  professionalSummary: z.string().max(4000).nullable().optional(),
  educationSummary: z.string().max(2000).nullable().optional(),
});

export const adminEmployeeUpdateSchema = adminEmployeeCreateSchema.partial();

export const skillCreateSchema = z.object({
  skillName: z.string().min(1).max(100),
  category: z.nativeEnum(SkillCategory).default(SkillCategory.OTHER),
  experienceYears: z.number().min(0).max(50).default(0),
  proficiency: z.nativeEnum(ProficiencyLevel).default(ProficiencyLevel.INTERMEDIATE),
  isPrimary: z.boolean().default(false),
  lastUsedYear: z.number().int().min(1980).max(2100).nullable().optional(),
});

export const skillUpdateSchema = skillCreateSchema.partial();

export const projectCreateSchema = z
  .object({
    projectName: z.string().min(1).max(150),
    clientName: z.string().max(150).nullable().optional(),
    domain: z.string().max(100).nullable().optional(),
    startDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid startDate'),
    endDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid endDate')
      .nullable()
      .optional(),
    isOngoing: z.boolean().default(false),
    role: z.string().min(1).max(100),
    technologies: z.array(z.string().min(1)).default([]),
    responsibilities: z.string().max(3000).nullable().optional(),
    description: z.string().max(3000).nullable().optional(),
    achievements: z.string().max(2000).nullable().optional(),
  })
  .refine(
    (data) => {
      if (data.endDate && !data.isOngoing) {
        return new Date(data.endDate) >= new Date(data.startDate);
      }
      return true;
    },
    { message: 'Project end date cannot be before start date', path: ['endDate'] }
  );

export const projectUpdateSchema = z
  .object({
    projectName: z.string().min(1).max(150).optional(),
    clientName: z.string().max(150).nullable().optional(),
    domain: z.string().max(100).nullable().optional(),
    startDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid startDate')
      .optional(),
    endDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid endDate')
      .nullable()
      .optional(),
    isOngoing: z.boolean().optional(),
    role: z.string().min(1).max(100).optional(),
    technologies: z.array(z.string().min(1)).optional(),
    responsibilities: z.string().max(3000).nullable().optional(),
    description: z.string().max(3000).nullable().optional(),
    achievements: z.string().max(2000).nullable().optional(),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate && !data.isOngoing) {
        return new Date(data.endDate) >= new Date(data.startDate);
      }
      return true;
    },
    { message: 'Project end date cannot be before start date', path: ['endDate'] }
  );

export const availabilityUpdateSchema = z.object({
  status: z.nativeEnum(AvailabilityStatus),
  availableFromDate: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid availableFromDate')
    .nullable()
    .optional(),
  expectedReleaseDate: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid expectedReleaseDate')
    .nullable()
    .optional(),
  internalNotes: z.string().max(2000).nullable().optional(),
  clearInterview: z.boolean().optional(),
});

export const allocationCreateSchema = z
  .object({
    employeeId: z.string().min(1),
    projectOpeningId: z.string().min(1).nullable().optional(),
    projectName: z.string().min(1).max(150),
    clientName: z.string().max(150).nullable().optional(),
    role: z.string().min(1).max(100),
    allocationPct: z.number().int().min(1).max(100).optional().default(100),
    startDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid startDate')
      .optional(),
    expectedEndDate: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid expectedEndDate')
      .optional(),
    reportingManager: z.string().max(120).nullable().optional(),
    notes: z.string().max(2000).nullable().optional(),
  });

export const allocationUpdateSchema = z.object({
  projectName: z.string().min(1).max(150).optional(),
  clientName: z.string().max(150).nullable().optional(),
  role: z.string().min(1).max(100).optional(),
  allocationPct: z.number().int().min(1).max(100).optional(),
  expectedEndDate: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid expectedEndDate')
    .optional(),
  reportingManager: z.string().max(120).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export const allocationReleaseSchema = z.object({
  actualEndDate: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid actualEndDate')
    .optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export const interviewCreateSchema = z.object({
  employeeId: z.string().min(1),
  clientName: z.string().min(1).max(150),
  projectOpeningId: z.string().min(1).nullable().optional(),
  projectOrOpportunity: z.string().min(1).max(150),
  interviewDate: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid interviewDate')
    .nullable()
    .optional(),
  roundName: z.string().min(1).max(100),
  status: z.nativeEnum(InterviewStatus).default(InterviewStatus.SCHEDULED),
  result: z.nativeEnum(InterviewResult).default(InterviewResult.PENDING),
  internalFeedback: z.string().max(3000).nullable().optional(),
  sharedFeedback: z.string().max(3000).nullable().optional(),
  isStatusShared: z.boolean().default(false),
});

export const interviewUpdateSchema = interviewCreateSchema
  .omit({ employeeId: true })
  .extend({ reportingManager: z.string().trim().max(120).nullable() })
  .partial();

export const projectOpeningCreateSchema = z.object({
  projectName: z.string().min(1, 'Project name is required').max(150),
  leadName: z.string().trim().min(1, 'Project lead / manager is required').max(120),
  roleTitle: z.string().min(1, 'Role title is required').max(120),
  workCategory: z.enum(['Developer', 'Testing', 'UI / UX Designer', 'DevOps']).default('Developer'),
  availableSeats: z.number().int().min(0).max(500).default(1),
  requiredSkills: z.array(z.string().trim().min(1).max(80)).min(1, 'Add at least one required skill'),
  description: z.string().max(3000).nullable().optional(),
  status: z.enum(['OPEN', 'FILLED']).default('OPEN'),
});

export const projectOpeningUpdateSchema = projectOpeningCreateSchema.partial();
