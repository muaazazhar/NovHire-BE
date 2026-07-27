import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Roles } from '../../common/decorators';
import { RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import { ActivityLogsService } from './activity-logs.service';
import { ListActivityLogsDto } from './dto';

@ApiTags('Activity Logs')
@ApiBearerAuth()
@Controller('activity-logs')
export class ActivityLogsController {
  constructor(private readonly activityLogsService: ActivityLogsService) {}

  @Get('me')
  @ApiOperation({ summary: 'List activity logs for the current user' })
  findMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListActivityLogsDto,
  ) {
    return this.activityLogsService.findMyActivity(user.id, query);
  }

  @Get()
  @Roles(RoleSlug.ADMIN)
  @ApiOperation({ summary: 'List activity logs with filters (admin)' })
  findAll(@Query() query: ListActivityLogsDto) {
    return this.activityLogsService.findAll(query);
  }
}
