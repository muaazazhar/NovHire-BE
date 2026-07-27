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
  CreateCertificationDto,
  ListCertificationsDto,
  UpdateCertificationDto,
} from './dto';
import { CertificationsService } from './certifications.service';

@ApiTags('Certifications')
@ApiBearerAuth()
@Controller('certifications')
export class CertificationsController {
  constructor(private readonly certificationsService: CertificationsService) {}

  @Get()
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'List certifications for the current candidate' })
  findMine(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListCertificationsDto,
  ) {
    return this.certificationsService.findMine(user.id, query);
  }

  @Post()
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({
    summary: 'Add a certification to the current candidate profile',
  })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCertificationDto,
  ) {
    return this.certificationsService.create(user.id, dto);
  }

  @Patch(':id')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Update a certification' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCertificationDto,
  ) {
    return this.certificationsService.update(user.id, id, dto);
  }

  @Delete(':id')
  @Roles(RoleSlug.CANDIDATE, RoleSlug.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a certification' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.certificationsService.remove(user.id, id);
  }
}
