import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { InterviewStatus } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ScheduleInterviewDto } from './schedule-interview.dto';

export class UpdateInterviewDto extends PartialType(ScheduleInterviewDto) {
  @ApiPropertyOptional({ enum: InterviewStatus })
  @IsOptional()
  @IsEnum(InterviewStatus)
  status?: InterviewStatus;
}

export class CompleteInterviewDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  feedback?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

export class CancelInterviewDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}
