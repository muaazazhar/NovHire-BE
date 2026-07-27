import {
  Body,
  Controller,
  Delete,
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
  Public,
  RequirePermissions,
  Roles,
} from '../../common/decorators';
import { PermissionSlug, RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import { AttachSkillsDto } from './dto/attach-skills.dto';
import { CreateJobDto } from './dto/create-job.dto';
import { JobQueryDto } from './dto/job-query.dto';
import { UpdateJobDto } from './dto/update-job.dto';
import { JobsService } from './jobs.service';

@ApiTags('Jobs')
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List published jobs with filters' })
  findPublished(@Query() query: JobQueryDto) {
    return this.jobsService.findPublished(query);
  }

  @ApiBearerAuth()
  @Get('mine')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.JOBS_READ)
  @ApiOperation({ summary: 'List jobs for the current recruiter company' })
  findMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: JobQueryDto,
  ) {
    return this.jobsService.findMine(user, query);
  }

  @Public()
  @Get(':idOrSlug')
  @ApiOperation({ summary: 'Get job by id or slug (increments view count)' })
  findOne(@Param('idOrSlug') idOrSlug: string) {
    return this.jobsService.findByIdOrSlug(idOrSlug);
  }

  @ApiBearerAuth()
  @Post()
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.JOBS_WRITE)
  @ApiOperation({ summary: 'Create a job posting' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateJobDto,
  ) {
    return this.jobsService.create(user, dto);
  }

  @ApiBearerAuth()
  @Patch(':id')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.JOBS_WRITE)
  @ApiOperation({ summary: 'Update a job posting' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateJobDto,
  ) {
    return this.jobsService.update(user, id, dto);
  }

  @ApiBearerAuth()
  @Delete(':id')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.JOBS_DELETE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft delete a job' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.jobsService.softDelete(user, id);
  }

  @ApiBearerAuth()
  @Post(':id/publish')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.JOBS_PUBLISH)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Publish a job and seed ATS stages if needed' })
  publish(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.jobsService.publish(user, id);
  }

  @ApiBearerAuth()
  @Post(':id/close')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.JOBS_WRITE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Close a job posting' })
  close(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.jobsService.close(user, id);
  }

  @ApiBearerAuth()
  @Post(':id/archive')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.JOBS_WRITE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive a job posting' })
  archive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.jobsService.archive(user, id);
  }

  @ApiBearerAuth()
  @Post(':id/skills')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.JOBS_WRITE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Attach or upsert skills on a job' })
  attachSkills(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AttachSkillsDto,
  ) {
    return this.jobsService.attachSkills(user, id, dto);
  }
}
