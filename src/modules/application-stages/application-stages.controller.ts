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
import { ApplicationStagesService } from './application-stages.service';
import { CreateStageDto } from './dto/create-stage.dto';
import { ReorderStagesDto, UpdateStageDto } from './dto/update-stage.dto';

@ApiTags('Application Stages')
@Controller('application-stages')
export class ApplicationStagesController {
  constructor(private readonly stagesService: ApplicationStagesService) {}

  @Public()
  @Get('defaults')
  @ApiOperation({
    summary: 'Get default/global ATS stages (template when none stored)',
  })
  findDefaults() {
    return this.stagesService.findDefaults();
  }

  @ApiBearerAuth()
  @Get('job/:jobId')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN, RoleSlug.CANDIDATE)
  @RequirePermissions(PermissionSlug.APPLICATIONS_READ)
  @ApiOperation({ summary: 'List ATS stages for a job' })
  findByJob(@Param('jobId', ParseUUIDPipe) jobId: string) {
    return this.stagesService.findByJob(jobId);
  }

  @ApiBearerAuth()
  @Post('job/:jobId')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.APPLICATIONS_MANAGE)
  @ApiOperation({ summary: 'Create a custom stage for a job' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Body() dto: CreateStageDto,
  ) {
    return this.stagesService.create(user, jobId, dto);
  }

  @ApiBearerAuth()
  @Post('job/:jobId/seed')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.APPLICATIONS_MANAGE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Seed DEFAULT_ATS_STAGES for a job' })
  seedDefaults(
    @CurrentUser() user: AuthenticatedUser,
    @Param('jobId', ParseUUIDPipe) jobId: string,
  ) {
    return this.stagesService.seedDefaults(user, jobId);
  }

  @ApiBearerAuth()
  @Post('job/:jobId/reorder')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.APPLICATIONS_MANAGE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reorder stages for a job' })
  reorder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Body() dto: ReorderStagesDto,
  ) {
    return this.stagesService.reorder(user, jobId, dto);
  }

  @ApiBearerAuth()
  @Patch(':id')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.APPLICATIONS_MANAGE)
  @ApiOperation({ summary: 'Update a stage' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStageDto,
  ) {
    return this.stagesService.update(user, id, dto);
  }

  @ApiBearerAuth()
  @Delete(':id')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.APPLICATIONS_MANAGE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a custom stage' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.stagesService.remove(user, id);
  }
}
