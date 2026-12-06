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
import { CompaniesService } from './companies.service';
import {
  CreateCompanyDto,
  ListCompaniesDto,
  UpdateCompanyDto,
} from './dto/companies.dto';
import { CurrentUser, Public, RequirePermissions, Roles } from '../../common/decorators';
import type { AuthenticatedUser } from '../../common/interfaces';
import { PermissionSlug, RoleSlug } from '../../common/enums';

@ApiTags('Companies')
@ApiBearerAuth()
@Controller('companies')
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Public list of companies' })
  findAll(@Query() query: ListCompaniesDto) {
    return this.companiesService.findAll(query);
  }

  @Public()
  @Get('slug/:slug')
  @ApiOperation({ summary: 'Get company by slug' })
  findBySlug(@Param('slug') slug: string) {
    return this.companiesService.findBySlug(slug);
  }

  @Post()
  @Roles(RoleSlug.ADMIN, RoleSlug.RECRUITER)
  @RequirePermissions(PermissionSlug.COMPANIES_WRITE)
  @ApiOperation({ summary: 'Create a company' })
  create(@Body() dto: CreateCompanyDto) {
    return this.companiesService.create(dto);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get company by id' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.companiesService.findOne(id);
  }

  @Patch(':id')
  @Roles(RoleSlug.ADMIN, RoleSlug.RECRUITER)
  @RequirePermissions(PermissionSlug.COMPANIES_WRITE)
  @ApiOperation({ summary: 'Update a company' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCompanyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.companiesService.update(id, dto, user);
  }

  @Delete(':id')
  @Roles(RoleSlug.ADMIN)
  @RequirePermissions(PermissionSlug.COMPANIES_DELETE)
  @ApiOperation({ summary: 'Soft delete a company' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.companiesService.remove(id);
  }
}
