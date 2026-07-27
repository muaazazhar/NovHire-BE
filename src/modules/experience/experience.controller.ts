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
import {
  CreateExperienceDto,
  ListExperienceDto,
  UpdateExperienceDto,
} from './dto';
import { ExperienceService } from './experience.service';

@ApiTags('Experience')
@ApiBearerAuth()
@Controller('experience')
export class ExperienceController {
  constructor(private readonly experienceService: ExperienceService) {}

  @Get()
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'List experience for the current candidate' })
  findMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListExperienceDto,
  ) {
    return this.experienceService.findMine(user.id, query);
  }

  @Get('candidate/:candidateId')
  @Roles(RoleSlug.ADMIN, RoleSlug.RECRUITER)
  @RequirePermissions(PermissionSlug.CANDIDATES_READ)
  @ApiOperation({ summary: 'List experience by candidate id' })
  findByCandidateId(
    @Param('candidateId', ParseUUIDPipe) candidateId: string,
  ) {
    return this.experienceService.findByCandidateId(candidateId);
  }

  @Post()
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Add experience to the current candidate profile' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateExperienceDto,
  ) {
    return this.experienceService.create(user.id, dto);
  }

  @Patch(':id')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Update an experience entry' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateExperienceDto,
  ) {
    return this.experienceService.update(user.id, id, dto);
  }

  @Delete(':id')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an experience entry' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.experienceService.remove(user.id, id);
  }
}
