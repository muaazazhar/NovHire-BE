import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequirePermissions } from '../../common/decorators';
import { PermissionSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import { DashboardQueryDto } from './dto';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  @RequirePermissions(PermissionSlug.DASHBOARD_READ)
  @ApiOperation({
    summary: 'Role-aware dashboard stats with charts-ready aggregates',
  })
  getDashboard(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: DashboardQueryDto,
  ) {
    return this.dashboardService.getDashboard(user, query);
  }
}
