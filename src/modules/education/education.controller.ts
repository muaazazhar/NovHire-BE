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
import { CurrentUser, Roles } from '../../common/decorators';
import { RoleSlug } from '../../common/enums';
import type { AuthenticatedUser } from '../../common/interfaces';
import {
  CreateEducationDto,
  ListEducationDto,
  UpdateEducationDto,
} from './dto';
import { EducationService } from './education.service';

@ApiTags('Education')
@ApiBearerAuth()
@Controller('education')
export class EducationController {
  constructor(private readonly educationService: EducationService) {}

  @Get()
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'List education for the current candidate' })
  findMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListEducationDto,
  ) {
    return this.educationService.findMine(user.id, query);
  }

  @Post()
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Add education to the current candidate profile' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateEducationDto,
  ) {
    return this.educationService.create(user.id, dto);
  }

  @Patch(':id')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Update an education entry' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEducationDto,
  ) {
    return this.educationService.update(user.id, id, dto);
  }

  @Delete(':id')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an education entry' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.educationService.remove(user.id, id);
  }
}
