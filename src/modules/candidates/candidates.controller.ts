import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CandidatesService } from './candidates.service';
import { ListCandidatesDto, UpdateCandidateDto } from './dto/candidates.dto';
import {
  CurrentUser,
  RequirePermissions,
  Roles,
} from '../../common/decorators';
import { PermissionSlug, RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';

@ApiTags('Candidates')
@ApiBearerAuth()
@Controller('candidates')
export class CandidatesController {
  constructor(private readonly candidatesService: CandidatesService) {}

  @Get('me')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Get current candidate profile' })
  getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.candidatesService.getMyProfile(user.id);
  }

  @Patch('me')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Update current candidate profile' })
  updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateCandidateDto,
  ) {
    return this.candidatesService.updateMyProfile(user.id, dto);
  }

  @Get()
  @Roles(RoleSlug.ADMIN, RoleSlug.RECRUITER)
  @RequirePermissions(PermissionSlug.CANDIDATES_READ)
  @ApiOperation({ summary: 'List candidates (recruiter/admin)' })
  findAll(@Query() query: ListCandidatesDto) {
    return this.candidatesService.findAll(query);
  }

  @Get(':id')
  @Roles(RoleSlug.ADMIN, RoleSlug.RECRUITER)
  @RequirePermissions(PermissionSlug.CANDIDATES_READ)
  @ApiOperation({
    summary: 'Get candidate by id with skills, experience, and education',
  })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.candidatesService.findOne(id);
  }

  @Patch(':id')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.CANDIDATES_WRITE)
  @ApiOperation({ summary: 'Update candidate profile (admin)' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCandidateDto,
  ) {
    return this.candidatesService.update(id, dto);
  }
}
