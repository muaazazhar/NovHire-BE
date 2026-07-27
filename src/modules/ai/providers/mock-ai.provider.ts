import { Injectable } from '@nestjs/common';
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

/**
 * Deterministic mock provider for local/dev and tests.
 * Never calls external APIs; output is derived from input text.
 */
@Injectable()
export class MockAiProvider implements AiProvider {
  async parseResume(resumeText: string): Promise<ParseResumeResult> {
    const lines = resumeText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const emailMatch = resumeText.match(
      /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
    );
    const phoneMatch = resumeText.match(/(\+?\d[\d\s().-]{7,}\d)/);

    const skillsSection = this.extractSection(resumeText, /skills?/i);
    const skills = skillsSection
      ? skillsSection
          .split(/[,|;•\n]/)
          .map((s) => s.trim())
          .filter((s) => s.length > 1 && s.length < 40)
          .slice(0, 20)
      : this.guessSkills(resumeText);

    const locationLine =
      this.findLine(lines, /^location\s*:/i) ??
      this.findLine(lines, /location|city|based in/i);
    const location = locationLine
      ? locationLine.replace(/^location\s*:\s*/i, '').trim()
      : null;

    const experiences = this.parseExperienceLines(
      this.extractSection(resumeText, /experience|work history|employment/i) ??
        '',
    );
    const education = this.parseEducationLines(
      this.extractSection(resumeText, /education|academic/i) ?? '',
    );

    return {
      personalInfo: {
        fullName: lines[0] ?? null,
        email: emailMatch?.[0] ?? null,
        phone: phoneMatch?.[0]?.trim() ?? null,
        location,
      },
      headline: lines[1] ?? null,
      summary: this.extractSection(resumeText, /summary|profile|about/i),
      skills,
      experiences:
        experiences.length > 0
          ? experiences
          : [
              {
                companyName: 'Example Corp',
                title: 'Software Engineer',
                description: 'Built and maintained production systems.',
                startDate: '2020-01',
                endDate: null,
              },
            ],
      education:
        education.length > 0
          ? education
          : [
              {
                institution: 'State University',
                degree: 'B.S.',
                field: 'Computer Science',
                startDate: '2016-09',
                endDate: '2020-05',
              },
            ],
      certifications: [],
    };
  }

  async scoreResume(
    resumeText: string,
    jobDescription: string,
  ): Promise<ScoreResumeResult> {
    const resumeSkills = this.guessSkills(resumeText);
    const jobSkills = this.guessSkills(jobDescription);
    const matched = resumeSkills.filter((s) =>
      jobSkills.some((j) => j.toLowerCase() === s.toLowerCase()),
    );
    const missing = jobSkills.filter(
      (j) => !matched.some((m) => m.toLowerCase() === j.toLowerCase()),
    );

    const skillsMatch =
      jobSkills.length === 0
        ? 70
        : Math.round((matched.length / jobSkills.length) * 100);
    const experienceMatch = Math.min(
      95,
      50 + Math.floor(resumeText.length / 200),
    );
    const educationMatch = /bachelor|master|phd|degree|university/i.test(
      resumeText,
    )
      ? 80
      : 55;
    const overallScore = Math.round(
      skillsMatch * 0.5 + experienceMatch * 0.3 + educationMatch * 0.2,
    );

    return {
      overallScore,
      skillsMatch,
      experienceMatch,
      educationMatch,
      strengths:
        matched.length > 0
          ? matched.slice(0, 5)
          : ['Clear written communication', 'Relevant background'],
      gaps:
        missing.length > 0
          ? missing.slice(0, 5)
          : ['Limited domain-specific keywords'],
      recommendation:
        overallScore >= 75
          ? 'Strong candidate — proceed to interview'
          : overallScore >= 55
            ? 'Moderate fit — review manually'
            : 'Weak fit — consider other applicants',
    };
  }

  async candidateSummary(
    candidate: StructuredCandidate,
  ): Promise<CandidateSummaryResult> {
    const name = [candidate.firstName, candidate.lastName]
      .filter(Boolean)
      .join(' ')
      .trim() || 'Candidate';
    const skills = candidate.skills ?? [];
    const years = candidate.yearsOfExperience ?? candidate.experiences?.length ?? 0;

    return {
      summary: `${name} is a ${candidate.headline ?? 'professional'} with approximately ${years} year(s) of experience${
        skills.length ? `, skilled in ${skills.slice(0, 5).join(', ')}` : ''
      }. ${candidate.summary ?? ''}`.trim(),
      highlights: [
        ...(skills.slice(0, 3).map((s) => `Proficiency in ${s}`)),
        candidate.location ? `Based in ${candidate.location}` : 'Open to opportunities',
      ].filter(Boolean),
      suggestedRoles: skills.includes('React')
        ? ['Frontend Engineer', 'Full-Stack Engineer']
        : skills.includes('Python')
          ? ['Backend Engineer', 'Data Engineer']
          : ['Software Engineer', 'Product Engineer'],
      seniority:
        years >= 8 ? 'senior' : years >= 4 ? 'mid' : years >= 1 ? 'junior' : 'entry',
    };
  }

  async generateJobDescription(
    input: GenerateJobDescriptionInput,
  ): Promise<GenerateJobDescriptionResult> {
    const company = input.companyName ?? 'Our company';
    const requirements =
      input.requirements?.length
        ? input.requirements
        : [
            `Proven experience relevant to ${input.title}`,
            'Strong communication and collaboration skills',
            'Ability to work in a fast-paced environment',
          ];

    return {
      title: input.title,
      description: `${company} is hiring a ${input.title}${
        input.location ? ` based in ${input.location}` : ''
      }${input.isRemote ? ' (remote-friendly)' : ''}. This ${
        input.employmentType ?? 'FULL_TIME'
      } role (${input.experienceLevel ?? 'MID'} level) focuses on delivering high-impact work with a collaborative team.`,
      requirements,
      responsibilities: [
        `Own key deliverables related to ${input.title}`,
        'Collaborate with cross-functional partners',
        'Contribute to continuous improvement of processes and quality',
      ],
      benefits: [
        'Competitive compensation',
        'Flexible work arrangements',
        'Professional development budget',
      ],
    };
  }

  async generateCoverLetter(
    candidate: StructuredCandidate,
    job: StructuredJob,
  ): Promise<GenerateCoverLetterResult> {
    const name = [candidate.firstName, candidate.lastName]
      .filter(Boolean)
      .join(' ')
      .trim() || 'Applicant';
    const company = job.companyName ?? 'your company';
    const skills = (candidate.skills ?? []).slice(0, 5).join(', ');

    const coverLetter = `Dear Hiring Manager,

I am writing to express my interest in the ${job.title} role at ${company}. ${
      candidate.headline
        ? `As a ${candidate.headline}, `
        : ''
    }I bring relevant experience${skills ? ` in ${skills}` : ''} that aligns with your requirements.

${candidate.summary ?? 'I am motivated, detail-oriented, and excited to contribute to your team.'}

Thank you for your consideration.

Sincerely,
${name}`;

    return {
      coverLetter,
      tone: 'professional',
      wordCount: coverLetter.split(/\s+/).filter(Boolean).length,
    };
  }

  async matchJob(
    candidate: StructuredCandidate,
    job: StructuredJob,
  ): Promise<MatchJobResult> {
    const candidateSkills = (candidate.skills ?? []).map((s) => s.toLowerCase());
    const jobSkills = (job.skills ?? []).map((s) => s.toLowerCase());
    const reqText = Array.isArray(job.requirements)
      ? job.requirements.join(' ')
      : job.requirements ?? '';
    const inferredJobSkills =
      jobSkills.length > 0 ? jobSkills : this.guessSkills(reqText + ' ' + (job.description ?? '')).map((s) => s.toLowerCase());

    const matchedSkills = inferredJobSkills.filter((s) =>
      candidateSkills.includes(s),
    );
    const missingSkills = inferredJobSkills.filter(
      (s) => !candidateSkills.includes(s),
    );

    const matchScore =
      inferredJobSkills.length === 0
        ? 60
        : Math.round((matchedSkills.length / inferredJobSkills.length) * 100);

    const recommendation: MatchJobResult['recommendation'] =
      matchScore >= 80
        ? 'strong_fit'
        : matchScore >= 60
          ? 'good_fit'
          : matchScore >= 40
            ? 'partial_fit'
            : 'weak_fit';

    return {
      matchScore,
      matchedSkills: matchedSkills.map(this.capitalize),
      missingSkills: missingSkills.map(this.capitalize),
      rationale: `Matched ${matchedSkills.length} of ${inferredJobSkills.length || 'available'} job skills.`,
      recommendation,
    };
  }

  private capitalize = (s: string) =>
    s.length ? s.charAt(0).toUpperCase() + s.slice(1) : s;

  private guessSkills(text: string): string[] {
    const catalog = [
      'JavaScript',
      'TypeScript',
      'React',
      'Node.js',
      'NestJS',
      'Python',
      'Java',
      'SQL',
      'PostgreSQL',
      'MongoDB',
      'AWS',
      'Docker',
      'Kubernetes',
      'GraphQL',
      'Redis',
      'Prisma',
    ];
    return catalog.filter((skill) =>
      new RegExp(`\\b${skill.replace('.', '\\.')}\\b`, 'i').test(text),
    );
  }

  private extractSection(text: string, heading: RegExp): string | null {
    const parts = text.split(/\n(?=[A-Z][A-Za-z ]{2,40}\n)/);
    for (const part of parts) {
      const firstLine = part.split('\n')[0] ?? '';
      if (heading.test(firstLine)) {
        return part.split('\n').slice(1).join('\n').trim() || null;
      }
    }
    return null;
  }

  private findLine(lines: string[], pattern: RegExp): string | null {
    const hit = lines.find((l) => pattern.test(l));
    return hit ?? null;
  }

  private parseExperienceLines(section: string) {
    const items: ParseResumeResult['experiences'] = [];
    const lines = section
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const match = line.match(
        /^(.+?)\s+[—–\-]\s+(.+?)(?:\s*\(([^)]+)\))?$/u,
      );
      if (!match) continue;
      const [, companyName, title, dates] = match;
      const [startDate, endDate] = this.splitDateRange(dates);
      const description =
        lines[i + 1] && !/—|–|-/.test(lines[i + 1]) ? lines[i + 1] : null;
      items.push({
        companyName: companyName.trim(),
        title: title.trim(),
        description,
        startDate,
        endDate,
      });
    }
    return items.slice(0, 8);
  }

  private parseEducationLines(section: string) {
    const items: ParseResumeResult['education'] = [];
    const lines = section
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines) {
      const match = line.match(
        /^(.+?)\s+[—–\-]\s+(.+?)(?:\s*\(([^)]+)\))?$/u,
      );
      if (!match) continue;
      const [, institution, degreeField, dates] = match;
      const [startDate, endDate] = this.splitDateRange(dates);
      const degreeParts = degreeField.split(/\s+in\s+/i);
      items.push({
        institution: institution.trim(),
        degree: degreeParts[0]?.trim() || degreeField.trim(),
        field: degreeParts[1]?.trim() || null,
        startDate,
        endDate,
      });
    }
    return items.slice(0, 6);
  }

  private splitDateRange(
    dates?: string,
  ): [string | null, string | null] {
    if (!dates) return [null, null];
    const normalized = dates.trim();

    const presentMatch = normalized.match(
      /^(\d{4}(?:-\d{2})?)\s*(?:—|–|-|to)\s*(present|current)$/i,
    );
    if (presentMatch) {
      return [presentMatch[1], null];
    }

    const rangeMatch = normalized.match(
      /^(\d{4}(?:-\d{2})?)\s*(?:—|–|-|to)\s*(\d{4}(?:-\d{2})?)$/i,
    );
    if (rangeMatch) {
      return [rangeMatch[1], rangeMatch[2]];
    }

    if (/^\d{4}(?:-\d{2})?$/.test(normalized)) {
      return [normalized, null];
    }

    return [null, null];
  }
}
