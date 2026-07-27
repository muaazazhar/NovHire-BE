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
import {
  AddCandidateSkillDto,
  CreateSkillDto,
  ListSkillsDto,
  UpdateCandidateSkillDto,
  UpdateSkillDto,
} from './dto';
import { SkillsService } from './skills.service';

@ApiTags('Skills')
@Controller('skills')
export class SkillsController {
  constructor(private readonly skillsService: SkillsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List and search skills' })
  findAll(@Query() query: ListSkillsDto) {
    return this.skillsService.findAll(query);
  }

  @ApiBearerAuth()
  @Get('me')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'List skills on the current candidate profile' })
  listMySkills(@CurrentUser() user: AuthenticatedUser) {
    return this.skillsService.listMySkills(user.id);
  }

  @ApiBearerAuth()
  @Post('me')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Add a skill to the current candidate profile' })
  addMySkill(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AddCandidateSkillDto,
  ) {
    return this.skillsService.addMySkill(user.id, dto);
  }

  @ApiBearerAuth()
  @Patch('me/:id')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Update a skill on the current candidate profile' })
  updateMySkill(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCandidateSkillDto,
  ) {
    return this.skillsService.updateMySkill(user.id, id, dto);
  }

  @ApiBearerAuth()
  @Delete('me/:id')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove a skill from the current candidate profile' })
  removeMySkill(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.skillsService.removeMySkill(user.id, id);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get a skill by id' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.skillsService.findOne(id);
  }

  @ApiBearerAuth()
  @Post()
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.SETTINGS_WRITE)
  @ApiOperation({ summary: 'Create a skill (admin)' })
  create(@Body() dto: CreateSkillDto) {
    return this.skillsService.create(dto);
  }

  @ApiBearerAuth()
  @Patch(':id')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.SETTINGS_WRITE)
  @ApiOperation({ summary: 'Update a skill (admin)' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSkillDto,
  ) {
    return this.skillsService.update(id, dto);
  }

  @ApiBearerAuth()
  @Delete(':id')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.SETTINGS_WRITE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a skill (admin)' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.skillsService.remove(id);
  }
}
