import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequirePermissions, Roles } from '../../common/decorators';
import { PermissionSlug, RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import {
  CreateSystemSettingDto,
  ListSystemSettingsDto,
  UpdateSystemSettingDto,
  UpdateUserSettingDto,
} from './dto';
import { SettingsService } from './settings.service';

@ApiTags('Settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get current user settings' })
  getMySettings(@CurrentUser() user: AuthenticatedUser) {
    return this.settingsService.getMySettings(user.id);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update current user settings' })
  updateMySettings(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateUserSettingDto,
  ) {
    return this.settingsService.updateMySettings(user.id, dto);
  }

  @Get('system')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.SETTINGS_READ)
  @ApiOperation({ summary: 'List system settings (admin)' })
  listSystemSettings(@Query() query: ListSystemSettingsDto) {
    return this.settingsService.listSystemSettings(query);
  }

  @Get('system/group/:group')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.SETTINGS_READ)
  @ApiOperation({ summary: 'List system settings by group (admin)' })
  listByGroup(@Param('group') group: string) {
    return this.settingsService.listSystemSettingsByGroup(group);
  }

  @Get('system/:key')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.SETTINGS_READ)
  @ApiOperation({ summary: 'Get a system setting by key (admin)' })
  getByKey(@Param('key') key: string) {
    return this.settingsService.getSystemSettingByKey(key);
  }

  @Post('system')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.SETTINGS_WRITE)
  @ApiOperation({ summary: 'Create a system setting (admin)' })
  createSystemSetting(@Body() dto: CreateSystemSettingDto) {
    return this.settingsService.createSystemSetting(dto);
  }

  @Patch('system/:key')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.SETTINGS_WRITE)
  @ApiOperation({ summary: 'Update a system setting by key (admin)' })
  updateSystemSetting(
    @Param('key') key: string,
    @Body() dto: UpdateSystemSettingDto,
  ) {
    return this.settingsService.updateSystemSetting(key, dto);
  }

  @Delete('system/:key')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.SETTINGS_WRITE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a system setting by key (admin)' })
  deleteSystemSetting(@Param('key') key: string) {
    return this.settingsService.deleteSystemSetting(key);
  }
}
