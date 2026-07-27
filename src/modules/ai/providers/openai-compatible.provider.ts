import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AiProvider,
  CandidateSummaryResult,
  GenerateCoverLetterResult,
  GenerateJobDescriptionInput,
  GenerateJobDescriptionResult,
  MatchJobResult,
  ParseResumeResult,
  ScoreResumeResult,
  StructuredCandidate,
  StructuredJob,
} from './ai-provider.interface';

type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

const DEFAULT_BASE_URLS: Record<string, string> = {
  openai: 'https://api.openai.com/v1',
  groq: 'https://api.groq.com/openai/v1',
  anthropic: 'https://api.anthropic.com/v1',
};

@Injectable()
export class OpenAiCompatibleProvider implements AiProvider {
  private readonly logger = new Logger(OpenAiCompatibleProvider.name);
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(private readonly config: ConfigService) {
    const provider = (this.config.get<string>('ai.provider') || 'openai').toLowerCase();
    this.apiKey = this.config.get<string>('ai.apiKey') || '';
    this.model = this.config.get<string>('ai.model') || 'gpt-4o-mini';
    this.baseUrl = (
      this.config.get<string>('ai.baseUrl') ||
      DEFAULT_BASE_URLS[provider] ||
      DEFAULT_BASE_URLS.openai
    ).replace(/\/$/, '');

    if (!this.apiKey) {
      this.logger.warn('AI_API_KEY is empty; OpenAI-compatible calls will fail');
    }
  }

  parseResume(resumeText: string): Promise<ParseResumeResult> {
    return this.chatJson<ParseResumeResult>(
      'You extract structured resume data. Return JSON only matching the schema.',
      `Parse this resume into JSON with keys: personalInfo{fullName,email,phone,location}, headline, summary, skills[], experiences[{companyName,title,description,startDate,endDate}], education[{institution,degree,field,startDate,endDate}], certifications[].\n\nResume:\n${resumeText}`,
    );
  }

  scoreResume(
    resumeText: string,
    jobDescription: string,
  ): Promise<ScoreResumeResult> {
    return this.chatJson<ScoreResumeResult>(
      'You score candidate resumes against job descriptions. Return JSON only.',
      `Score this resume vs the job. Return JSON: overallScore (0-100), skillsMatch, experienceMatch, educationMatch, strengths[], gaps[], recommendation (string).\n\nJob:\n${jobDescription}\n\nResume:\n${resumeText}`,
    );
  }

  candidateSummary(
    candidate: StructuredCandidate,
  ): Promise<CandidateSummaryResult> {
    return this.chatJson<CandidateSummaryResult>(
      'You write concise recruiter-facing candidate summaries. Return JSON only.',
      `Summarize this candidate. Return JSON: summary, highlights[], suggestedRoles[], seniority.\n\nCandidate:\n${JSON.stringify(candidate)}`,
    );
  }

  generateJobDescription(
    input: GenerateJobDescriptionInput,
  ): Promise<GenerateJobDescriptionResult> {
    return this.chatJson<GenerateJobDescriptionResult>(
      'You write professional job descriptions. Return JSON only.',
      `Generate a job posting. Return JSON: title, description, requirements[], responsibilities[], benefits[].\n\nInput:\n${JSON.stringify(input)}`,
    );
  }

  generateCoverLetter(
    candidate: StructuredCandidate,
    job: StructuredJob,
  ): Promise<GenerateCoverLetterResult> {
    return this.chatJson<GenerateCoverLetterResult>(
      'You write tailored cover letters. Return JSON only.',
      `Write a cover letter. Return JSON: coverLetter, tone, wordCount.\n\nCandidate:\n${JSON.stringify(candidate)}\n\nJob:\n${JSON.stringify(job)}`,
    );
  }

  matchJob(
    candidate: StructuredCandidate,
    job: StructuredJob,
  ): Promise<MatchJobResult> {
    return this.chatJson<MatchJobResult>(
      'You match candidates to jobs. Return JSON only.',
      `Match candidate to job. Return JSON: matchScore (0-100), matchedSkills[], missingSkills[], rationale, recommendation (strong_fit|good_fit|partial_fit|weak_fit).\n\nCandidate:\n${JSON.stringify(candidate)}\n\nJob:\n${JSON.stringify(job)}`,
    );
  }

  private async chatJson<T>(system: string, user: string): Promise<T> {
    const content = await this.chat([
      { role: 'system', content: system },
      { role: 'user', content: user },
    ]);

    try {
      return JSON.parse(this.stripCodeFences(content)) as T;
    } catch (error) {
      this.logger.error(`Failed to parse AI JSON: ${(error as Error).message}`);
      throw new ServiceUnavailableException('AI provider returned invalid JSON');
    }
  }

  private async chat(messages: ChatMessage[]): Promise<string> {
    if (!this.apiKey) {
      throw new ServiceUnavailableException('AI_API_KEY is not configured');
    }

    const url = `${this.baseUrl}/chat/completions`;
    let response: Response;

    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages,
        }),
      });
    } catch (error) {
      this.logger.error(`AI request failed: ${(error as Error).message}`);
      throw new ServiceUnavailableException('Failed to reach AI provider');
    }

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      this.logger.error(`AI provider error ${response.status}: ${body}`);
      throw new ServiceUnavailableException(
        `AI provider error (${response.status})`,
      );
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new ServiceUnavailableException('AI provider returned empty content');
    }

    return content;
  }

  private stripCodeFences(text: string): string {
    const trimmed = text.trim();
    const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    return fenced?.[1]?.trim() ?? trimmed;
  }
}
