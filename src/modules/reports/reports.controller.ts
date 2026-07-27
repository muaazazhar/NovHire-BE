import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequirePermissions, Roles } from '../../common/decorators';
import { PermissionSlug, RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import { GenerateReportDto, ListReportsDto } from './dto';
import { ReportsService } from './reports.service';

@ApiTags('Reports')
@ApiBearerAuth()
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post('generate')
  @Roles(RoleSlug.ADMIN, RoleSlug.RECRUITER)
  @RequirePermissions(PermissionSlug.REPORTS_WRITE)
  @ApiOperation({ summary: 'Generate and save a report' })
  generate(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateReportDto,
  ) {
    return this.reportsService.generate(user.id, dto);
  }

  @Get()
  @Roles(RoleSlug.ADMIN, RoleSlug.RECRUITER)
  @RequirePermissions(PermissionSlug.REPORTS_READ)
  @ApiOperation({ summary: 'List saved reports' })
  findAll(@Query() query: ListReportsDto) {
    return this.reportsService.findAll(query);
  }

  @Get(':id')
  @Roles(RoleSlug.ADMIN, RoleSlug.RECRUITER)
  @RequirePermissions(PermissionSlug.REPORTS_READ)
  @ApiOperation({ summary: 'Get a saved report by id' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.reportsService.findOne(id);
  }

  @Delete(':id')
  @Roles(RoleSlug.ADMIN, RoleSlug.RECRUITER)
  @RequirePermissions(PermissionSlug.REPORTS_WRITE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a saved report' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.reportsService.remove(id);
  }
}
