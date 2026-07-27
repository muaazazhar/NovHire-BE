import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions, Roles } from '../../common/decorators';
import { PermissionSlug, RoleSlug } from '../../common/enums';
import { AnalyticsQueryDto } from './dto';
import { AnalyticsService } from './analytics.service';

@ApiTags('Analytics')
@ApiBearerAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('platform')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.ANALYTICS_READ)
  @ApiOperation({
    summary:
      'Platform analytics: time-series, conversion rates, top skills & companies',
  })
  getPlatform(@Query() query: AnalyticsQueryDto) {
    return this.analyticsService.getPlatformAnalytics(query);
  }
}
