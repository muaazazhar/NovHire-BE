import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ApplyJobDto {
  @ApiProperty()
  @IsUUID()
  jobId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  coverLetter?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ require_tld: false })
  resumeUrl?: string;

  @ApiPropertyOptional({ description: 'Optional AI/manual match score 0-100' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  matchScore?: number;

  @ApiPropertyOptional({ example: 'web' })
  @IsOptional()
  @IsString()
  source?: string;
}
