import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  RequirePermissions,
  Roles,
} from '../../common/decorators';
import { PermissionSlug, RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import { ApplicationsService } from './applications.service';
import { ApplicationQueryDto } from './dto/application-query.dto';
import { ApplyJobDto } from './dto/apply-job.dto';
import {
  MoveStageDto,
  UpdateApplicationStatusDto,
  UpdateMatchScoreDto,
} from './dto/update-application.dto';

@ApiTags('Applications')
@ApiBearerAuth()
@Controller('applications')
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Post()
  @Roles(RoleSlug.CANDIDATE)
  @RequirePermissions(PermissionSlug.APPLICATIONS_WRITE)
  @ApiOperation({ summary: 'Apply to a published job' })
  apply(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ApplyJobDto,
  ) {
    return this.applicationsService.apply(user, dto);
  }

  @Get('me')
  @Roles(RoleSlug.CANDIDATE)
  @RequirePermissions(PermissionSlug.APPLICATIONS_READ)
  @ApiOperation({ summary: 'List own applications' })
  findMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ApplicationQueryDto,
  ) {
    return this.applicationsService.findMine(user, query);
  }

  @Get('company')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.APPLICATIONS_READ)
  @ApiOperation({
    summary: 'List applications for the recruiter company (or all for admin)',
  })
  findForCompany(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ApplicationQueryDto,
  ) {
    return this.applicationsService.findForCompany(user, query);
  }

  @Get('job/:jobId')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.APPLICATIONS_READ)
  @ApiOperation({ summary: 'List applications for a job' })
  findByJob(
    @CurrentUser() user: AuthenticatedUser,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Query() query: ApplicationQueryDto,
  ) {
    return this.applicationsService.findByJob(user, jobId, query);
  }

  @Get(':id')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.APPLICATIONS_READ)
  @ApiOperation({ summary: 'Get application by id' })
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.applicationsService.findOne(user, id);
  }

  @Patch(':id/stage')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.APPLICATIONS_MANAGE)
  @ApiOperation({ summary: 'Move application to another ATS stage' })
  moveStage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveStageDto,
  ) {
    return this.applicationsService.moveStage(user, id, dto);
  }

  @Patch(':id/status')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.APPLICATIONS_WRITE)
  @ApiOperation({
    summary: 'Update application status (reject/hire/withdraw)',
  })
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateApplicationStatusDto,
  ) {
    return this.applicationsService.updateStatus(user, id, dto);
  }

  @Post(':id/shortlist')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.APPLICATIONS_MANAGE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Shortlist application (move to screening)' })
  shortlist(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { note?: string },
  ) {
    return this.applicationsService.shortlist(user, id, body?.note);
  }

  @Patch(':id')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.APPLICATIONS_MANAGE)
  @ApiOperation({ summary: 'Update match score, AI summary, or notes' })
  updateDetails(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMatchScoreDto,
  ) {
    return this.applicationsService.updateDetails(user, id, dto);
  }
}
