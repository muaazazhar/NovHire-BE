import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, IsArray, IsUUID } from 'class-validator';
import { PaginationDto } from '../../../common/dto/pagination.dto';

export class ListRolesDto extends PaginationDto {}

export class AssignPermissionsDto {
  @ApiProperty({
    type: [String],
    description: 'Permission UUIDs to assign to the role (replaces existing)',
    example: ['11111111-1111-1111-1111-111111111111'],
  })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('4', { each: true })
  permissionIds!: string[];
}
