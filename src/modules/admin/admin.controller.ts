import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions, Roles } from '../../common/decorators';
import { PermissionSlug, RoleSlug } from '../../common/enums';
import { AdminService } from './admin.service';

@ApiTags('Admin')
@ApiBearerAuth()
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('analytics')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.ANALYTICS_READ)
  @ApiOperation({
    summary: 'System analytics for admin dashboard (SystemAnalytics shape)',
  })
  getAnalytics() {
    return this.adminService.getSystemAnalytics();
  }
}
