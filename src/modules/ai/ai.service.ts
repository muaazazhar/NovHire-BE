import { Inject, Injectable } from '@nestjs/common';
import {
  AI_PROVIDER,
  type AiProvider,
  type CandidateSummaryResult,
  type GenerateCoverLetterResult,
  type GenerateJobDescriptionResult,
  type MatchJobResult,
  type ParseResumeResult,
  type ScoreResumeResult,
  type StructuredCandidate,
  type StructuredJob,
  type GenerateJobDescriptionInput,
} from './providers/ai-provider.interface';

/**
 * AI orchestration service.
 *
 * CRITICAL: This service MUST NEVER query the database.
 * Callers (controllers / feature services) must fetch domain data and pass
 * structured DTOs into these methods.
 */
@Injectable()
export class AiService {
  constructor(
    @Inject(AI_PROVIDER) private readonly provider: AiProvider,
  ) {}

  parseResume(resumeText: string): Promise<ParseResumeResult> {
    return this.provider.parseResume(resumeText);
  }

  scoreResume(
    resumeText: string,
    jobDescription: string,
  ): Promise<ScoreResumeResult> {
    return this.provider.scoreResume(resumeText, jobDescription);
  }

  candidateSummary(
    candidate: StructuredCandidate,
  ): Promise<CandidateSummaryResult> {
    return this.provider.candidateSummary(candidate);
  }

  generateJobDescription(
    input: GenerateJobDescriptionInput,
  ): Promise<GenerateJobDescriptionResult> {
    return this.provider.generateJobDescription(input);
  }

  generateCoverLetter(
    candidate: StructuredCandidate,
    job: StructuredJob,
  ): Promise<GenerateCoverLetterResult> {
    return this.provider.generateCoverLetter(candidate, job);
  }

  matchJob(
    candidate: StructuredCandidate,
    job: StructuredJob,
  ): Promise<MatchJobResult> {
    return this.provider.matchJob(candidate, job);
  }
}
