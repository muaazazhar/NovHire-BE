import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../../common/decorators';
import { PermissionSlug } from '../../common/enums';
import {
  CandidateSummaryDto,
  GenerateCoverLetterDto,
  GenerateJobDescriptionDto,
  MatchJobDto,
  ParseResumeDto,
  ScoreResumeDto,
} from './dto';
import { AiService } from './ai.service';

/**
 * HTTP entry points accept structured payloads (or text). Feature modules that
 * hold IDs should load entities themselves and call AiService with DTOs —
 * AiService never touches the database.
 */
@ApiTags('AI')
@ApiBearerAuth()
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('parse-resume')
  @RequirePermissions(PermissionSlug.AI_USE)
  @ApiOperation({ summary: 'Parse resume text into structured JSON' })
  parseResume(@Body() dto: ParseResumeDto) {
    return this.aiService.parseResume(dto.resumeText);
  }

  @Post('score-resume')
  @RequirePermissions(PermissionSlug.AI_USE)
  @ApiOperation({ summary: 'Score a resume against a job description' })
  scoreResume(@Body() dto: ScoreResumeDto) {
    return this.aiService.scoreResume(dto.resumeText, dto.jobDescription);
  }

  @Post('candidate-summary')
  @RequirePermissions(PermissionSlug.AI_USE)
  @ApiOperation({ summary: 'Generate a candidate summary from structured data' })
  candidateSummary(@Body() dto: CandidateSummaryDto) {
    return this.aiService.candidateSummary(dto.candidate);
  }

  @Post('generate-job-description')
  @RequirePermissions(PermissionSlug.AI_USE)
  @ApiOperation({ summary: 'Generate a job description' })
  generateJobDescription(@Body() dto: GenerateJobDescriptionDto) {
    return this.aiService.generateJobDescription(dto);
  }

  @Post('generate-cover-letter')
  @RequirePermissions(PermissionSlug.AI_USE)
  @ApiOperation({ summary: 'Generate a cover letter from candidate + job DTOs' })
  generateCoverLetter(@Body() dto: GenerateCoverLetterDto) {
    return this.aiService.generateCoverLetter(dto.candidate, dto.job);
  }

  @Post('match-job')
  @RequirePermissions(PermissionSlug.AI_USE)
  @ApiOperation({ summary: 'Match a candidate profile to a job' })
  matchJob(@Body() dto: MatchJobDto) {
    return this.aiService.matchJob(dto.candidate, dto.job);
  }
}
