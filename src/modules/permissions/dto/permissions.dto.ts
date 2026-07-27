import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class ListPermissionsDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Filter by module name' })
  @IsOptional()
  @IsString()
  module?: string;
}
