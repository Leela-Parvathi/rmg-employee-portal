export type UserType = 'ADMIN_RMG' | 'EMPLOYEE';
export type AccountStatus = 'ACTIVE' | 'INACTIVE';

export type AvailabilityStatus = 'AVAILABLE' | 'ALLOCATED' | 'IN_INTERVIEW';

export type SkillCategory =
  | 'PROGRAMMING_LANGUAGE'
  | 'FRONTEND'
  | 'BACKEND'
  | 'DATABASE'
  | 'CLOUD'
  | 'DEVOPS_CICD'
  | 'AI_ML'
  | 'TESTING'
  | 'FRAMEWORKS_LIBRARIES'
  | 'OTHER';

export type ProficiencyLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';

export type InterviewStatus =
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'ON_HOLD'
  | 'CANCELLED';

export type InterviewResult = 'PENDING' | 'SELECTED' | 'REJECTED';

export interface AuthUser {
  id: string;
  email: string;
  userType: UserType;
  employeeId: string | null;
  employee?: {
    id: string;
    employeeCode: string;
    fullName: string;
    designation: string;
    department: string;
  } | null;
}

export interface EmployeeSkill {
  id: string;
  skillName: string;
  category: SkillCategory;
  experienceYears: number;
  proficiency: ProficiencyLevel;
  isPrimary: boolean;
  lastUsedYear?: number | null;
}

export interface EmployeeProject {
  id: string;
  projectName: string;
  clientName?: string | null;
  domain?: string | null;
  startDate: string;
  endDate?: string | null;
  isOngoing: boolean;
  role: string;
  technologies: string[];
  responsibilities?: string | null;
  description?: string | null;
  achievements?: string | null;
}

export interface EmployeeDocument {
  id: string;
  documentType: 'RESUME' | 'CERTIFICATE' | 'AVATAR';
  fileName: string;
  mimeType: string;
  fileSize: number;
  isActive: boolean;
  uploadedAt: string;
}

export type WorkCategory = 'Developer' | 'Testing' | 'UI / UX Designer' | 'DevOps';

export interface EmployeeProfile {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  phoneNumber?: string | null;
  designation: string;
  department: string;
  tier?: string | null;
  workCategory: WorkCategory;
  location?: string | null;
  joiningDate: string;
  totalExperienceYears: number;
  previousProjectName?: string | null;
  previousManagerName?: string | null;
  currentProjectName?: string | null;
  currentManagerName?: string | null;
  domain?: string | null;
  professionalSummary?: string | null;
  educationSummary?: string | null;
  lastProfileUpdatedAt: string;
  skills: EmployeeSkill[];
  projects: EmployeeProject[];
  documents: EmployeeDocument[];
  availability: {
    status: AvailabilityStatus;
    totalAllocationPct: number;
    availableFromDate?: string | null;
    expectedReleaseDate?: string | null;
    benchStartDate?: string | null;
    internalNotes?: string | null;
    updatedAt?: string;
  } | null;
  allocations: Array<{
    id: string;
    projectName: string;
    clientName?: string | null;
    role: string;
    reportingManager?: string | null;
    startDate: string;
    expectedEndDate: string;
    actualEndDate?: string | null;
    status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
  }>;
  interviews: Array<{
    id: string;
    clientName: string;
    projectOrOpportunity: string;
    interviewDate?: string | null;
    roundName: string;
    status: InterviewStatus;
    result: InterviewResult;
    internalFeedback?: string | null;
    sharedFeedback?: string | null;
    isStatusShared?: boolean;
  }>;
  completeness: {
    percentage: number;
    isComplete: boolean;
    sections: {
      basicDetails: boolean;
      professionalSummary: boolean;
      technicalSkills: boolean;
      projectExperience: boolean;
      education: boolean;
      resume: boolean;
    };
  };
}

export interface ProjectOpening {
  id: string;
  projectName: string;
  leadName?: string | null;
  roleTitle: string;
  workCategory: WorkCategory;
  availableSeats: number;
  requiredSkills: string[];
  description?: string | null;
  status: 'OPEN' | 'FILLED';
  createdAt: string;
  updatedAt: string;
}
