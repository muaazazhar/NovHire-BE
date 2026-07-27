export const AI_PROVIDER = Symbol('AI_PROVIDER');

export type StructuredCandidate = {
  firstName?: string;
  lastName?: string;
  email?: string;
  headline?: string;
  summary?: string;
  location?: string;
  skills?: string[];
  experiences?: Array<{
    companyName: string;
    title: string;
    description?: string;
    startDate?: string;
    endDate?: string | null;
  }>;
  education?: Array<{
    institution: string;
    degree?: string;
    field?: string;
    startDate?: string;
    endDate?: string | null;
  }>;
  yearsOfExperience?: number;
};

export type StructuredJob = {
  title: string;
  description?: string;
  requirements?: string | string[];
  responsibilities?: string | string[];
  employmentType?: string;
  experienceLevel?: string;
  location?: string;
  companyName?: string;
  skills?: string[];
};

export type ParseResumeResult = {
  personalInfo: {
    fullName: string | null;
    email: string | null;
    phone: string | null;
    location: string | null;
  };
  headline: string | null;
  summary: string | null;
  skills: string[];
  experiences: Array<{
    companyName: string;
    title: string;
    description: string | null;
    startDate: string | null;
    endDate: string | null;
  }>;
  education: Array<{
    institution: string;
    degree: string | null;
    field: string | null;
    startDate: string | null;
    endDate: string | null;
  }>;
  certifications: string[];
};

export type ScoreResumeResult = {
  overallScore: number;
  skillsMatch: number;
  experienceMatch: number;
  educationMatch: number;
  strengths: string[];
  gaps: string[];
  recommendation: string;
};

export type CandidateSummaryResult = {
  summary: string;
  highlights: string[];
  suggestedRoles: string[];
  seniority: string;
};

export type GenerateJobDescriptionResult = {
  title: string;
  description: string;
  requirements: string[];
  responsibilities: string[];
  benefits: string[];
};

export type GenerateCoverLetterResult = {
  coverLetter: string;
  tone: string;
  wordCount: number;
};

export type MatchJobResult = {
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  rationale: string;
  recommendation: 'strong_fit' | 'good_fit' | 'partial_fit' | 'weak_fit';
};

export type GenerateJobDescriptionInput = {
  title: string;
  requirements?: string[];
  companyName?: string;
  employmentType?: string;
  experienceLevel?: string;
  location?: string;
  isRemote?: boolean;
  tone?: string;
};

export interface AiProvider {
  parseResume(resumeText: string): Promise<ParseResumeResult>;
  scoreResume(
    resumeText: string,
    jobDescription: string,
  ): Promise<ScoreResumeResult>;
  candidateSummary(
    candidate: StructuredCandidate,
  ): Promise<CandidateSummaryResult>;
  generateJobDescription(
    input: GenerateJobDescriptionInput,
  ): Promise<GenerateJobDescriptionResult>;
  generateCoverLetter(
    candidate: StructuredCandidate,
    job: StructuredJob,
  ): Promise<GenerateCoverLetterResult>;
  matchJob(
    candidate: StructuredCandidate,
    job: StructuredJob,
  ): Promise<MatchJobResult>;
}
