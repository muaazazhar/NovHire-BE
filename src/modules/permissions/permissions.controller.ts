import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionsService } from './permissions.service';
import { ListPermissionsDto } from './dto/permissions.dto';
import { RequirePermissions, Roles } from '../../common/decorators';
import { PermissionSlug, RoleSlug } from '../../common/enums';

@ApiTags('Permissions')
@ApiBearerAuth()
@Controller('permissions')
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  @Get()
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.ROLES_READ)
  @ApiOperation({ summary: 'List permissions' })
  findAll(@Query() query: ListPermissionsDto) {
    return this.permissionsService.findAll(query);
  }
}
