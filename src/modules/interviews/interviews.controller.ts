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
  RequirePermissions,
  Roles,
} from '../../common/decorators';
import { PermissionSlug, RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import { InterviewQueryDto } from './dto/interview-query.dto';
import { ScheduleInterviewDto } from './dto/schedule-interview.dto';
import {
  CancelInterviewDto,
  CompleteInterviewDto,
  UpdateInterviewDto,
} from './dto/update-interview.dto';
import { InterviewsService } from './interviews.service';

@ApiTags('Interviews')
@ApiBearerAuth()
@Controller('interviews')
export class InterviewsController {
  constructor(private readonly interviewsService: InterviewsService) {}

  @Post()
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.INTERVIEWS_WRITE)
  @ApiOperation({ summary: 'Schedule an interview' })
  schedule(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ScheduleInterviewDto,
  ) {
    return this.interviewsService.schedule(user, dto);
  }

  @Get()
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN, RoleSlug.CANDIDATE)
  @RequirePermissions(PermissionSlug.INTERVIEWS_READ)
  @ApiOperation({
    summary: 'List interviews (scoped by role; filter by application/candidate/recruiter)',
  })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: InterviewQueryDto,
  ) {
    return this.interviewsService.findAll(user, query);
  }

  @Get(':id')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN, RoleSlug.CANDIDATE)
  @RequirePermissions(PermissionSlug.INTERVIEWS_READ)
  @ApiOperation({ summary: 'Get interview by id' })
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.interviewsService.findOne(user, id);
  }

  @Patch(':id')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.INTERVIEWS_WRITE)
  @ApiOperation({ summary: 'Update an interview' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateInterviewDto,
  ) {
    return this.interviewsService.update(user, id, dto);
  }

  @Post(':id/cancel')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.INTERVIEWS_WRITE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an interview' })
  cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelInterviewDto,
  ) {
    return this.interviewsService.cancel(user, id, dto);
  }

  @Post(':id/complete')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.INTERVIEWS_WRITE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Complete interview with feedback and rating' })
  complete(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteInterviewDto,
  ) {
    return this.interviewsService.complete(user, id, dto);
  }

  @Delete(':id')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.INTERVIEWS_WRITE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft delete an interview' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.interviewsService.softDelete(user, id);
  }
}
