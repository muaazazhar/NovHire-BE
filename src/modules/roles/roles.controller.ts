import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RolesService } from './roles.service';
import { AssignPermissionsDto, ListRolesDto } from './dto/roles.dto';
import { RequirePermissions, Roles } from '../../common/decorators';
import { PermissionSlug, RoleSlug } from '../../common/enums';

@ApiTags('Roles')
@ApiBearerAuth()
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.ROLES_READ)
  @ApiOperation({ summary: 'List roles' })
  findAll(@Query() query: ListRolesDto) {
    return this.rolesService.findAll(query);
  }

  @Get(':id')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.ROLES_READ)
  @ApiOperation({ summary: 'Get role with permissions' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.rolesService.findOne(id);
  }

  @Put(':id/permissions')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.ROLES_WRITE)
  @ApiOperation({ summary: 'Assign permissions to a role' })
  assignPermissions(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignPermissionsDto,
  ) {
    return this.rolesService.assignPermissions(id, dto);
  }
}
