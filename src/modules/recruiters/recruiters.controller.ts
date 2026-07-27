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
import { RecruitersService } from './recruiters.service';
import { ListRecruitersDto, UpdateRecruiterDto } from './dto/recruiters.dto';
import {
  CurrentUser,
  RequirePermissions,
  Roles,
} from '../../common/decorators';
import { PermissionSlug, RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';

@ApiTags('Recruiters')
@ApiBearerAuth()
@Controller('recruiters')
export class RecruitersController {
  constructor(private readonly recruitersService: RecruitersService) {}

  @Get('me')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Get current recruiter profile' })
  getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.recruitersService.getMyProfile(user.id);
  }

  @Patch('me')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Update current recruiter profile' })
  updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateRecruiterDto,
  ) {
    return this.recruitersService.updateMyProfile(user.id, dto);
  }

  @Get('company/:companyId')
  @RequirePermissions(PermissionSlug.COMPANIES_READ)
  @ApiOperation({ summary: 'List recruiters by company' })
  findByCompany(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Query() query: ListRecruitersDto,
  ) {
    return this.recruitersService.findByCompany(companyId, query);
  }

  @Get(':id')
  @RequirePermissions(PermissionSlug.COMPANIES_READ)
  @ApiOperation({ summary: 'Get recruiter by id' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.recruitersService.findOne(id);
  }

  @Patch(':id')
  @Roles(RoleSlug.RECRUITER, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Update recruiter profile' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRecruiterDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.recruitersService.update(id, dto, user);
  }
}
