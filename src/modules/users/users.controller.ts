import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';
import {
  CreateUserDto,
  ListUsersDto,
  UpdateProfileDto,
  UpdateUserDto,
} from './dto/users.dto';
import {
  CurrentUser,
  RequirePermissions,
  Roles,
} from '../../common/decorators';
import { PermissionSlug, RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.USERS_WRITE)
  @ApiOperation({ summary: 'Create a user (admin)' })
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  @Get()
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.USERS_READ)
  @ApiOperation({ summary: 'List and filter users (admin)' })
  findAll(@Query() query: ListUsersDto) {
    return this.usersService.findAll(query);
  }

  @Patch('me/profile')
  @ApiOperation({ summary: 'Update current user profile' })
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(user.id, dto);
  }

  @Get(':id')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.USERS_READ)
  @ApiOperation({ summary: 'Get user by id (admin)' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.findOne(id);
  }

  @Patch(':id')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.USERS_WRITE)
  @ApiOperation({ summary: 'Update user (admin)' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.update(id, dto);
  }

  @Delete(':id')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.USERS_DELETE)
  @ApiOperation({ summary: 'Soft delete user (admin)' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.remove(id);
  }
}
