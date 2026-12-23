export interface ProfileCompletenessInput {
  fullName?: string | null;
  phoneNumber?: string | null;
  designation?: string | null;
  department?: string | null;
  location?: string | null;
  professionalSummary?: string | null;
  educationSummary?: string | null;
  skillsCount: number;
  projectsCount: number;
  hasActiveResume: boolean;
}

export interface ProfileCompletenessResult {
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
}

export function calculateProfileCompleteness(
  input: ProfileCompletenessInput
): ProfileCompletenessResult {
  const sections = {
    basicDetails: Boolean(
      input.fullName && input.designation && input.department && input.location
    ),
    professionalSummary: Boolean(
      input.professionalSummary && input.professionalSummary.trim().length >= 20
    ),
    technicalSkills: input.skillsCount > 0,
    projectExperience: input.projectsCount > 0,
    education: Boolean(input.educationSummary && input.educationSummary.trim().length > 0),
    resume: input.hasActiveResume,
  };

  const total = Object.keys(sections).length;
  const completed = Object.values(sections).filter(Boolean).length;
  const percentage = Math.round((completed / total) * 100);

  return {
    percentage,
    isComplete: percentage === 100,
    sections,
  };
}
