import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsObject, IsOptional } from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class ListResumesDto extends PaginationDto {}

function toBoolean(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (['true', '1', 'yes'].includes(normalized)) return true;
    if (['false', '0', 'no'].includes(normalized)) return false;
  }
  return Boolean(value);
}

export class ParseResumeDto {
  @ApiPropertyOptional({
    description: 'Optional parsed payload override for testing',
    type: 'object',
    additionalProperties: true,
  })
  @IsOptional()
  @IsObject()
  parsedData?: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Apply parsed fields to the candidate profile (default true)',
    default: true,
  })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  applyToProfile?: boolean;
}

export class UploadResumeQueryDto {
  @ApiPropertyOptional({
    description: 'Set this resume as primary',
    default: true,
  })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  setPrimary?: boolean;

  @ApiPropertyOptional({
    description: 'Parse resume and update profile after upload (default true)',
    default: true,
  })
  @IsOptional()
  @Transform(({ value }) => toBoolean(value))
  @IsBoolean()
  parseAndApply?: boolean;
}
