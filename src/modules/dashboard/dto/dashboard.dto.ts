import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class DashboardQueryDto {
  @ApiPropertyOptional({
    description: 'Stats period key stored on DashboardStat (e.g. all_time, monthly)',
    default: 'all_time',
  })
  @IsOptional()
  @IsString()
  period?: string = 'all_time';
}
