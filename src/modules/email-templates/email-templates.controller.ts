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
import { Roles } from '../../common/decorators';
import { RoleSlug } from '../../common/enums';
import {
  CreateEmailTemplateDto,
  ListEmailTemplatesDto,
  PreviewEmailTemplateDto,
  UpdateEmailTemplateDto,
} from './dto';
import { EmailTemplatesService } from './email-templates.service';

@ApiTags('Email Templates')
@ApiBearerAuth()
@Controller('email-templates')
export class EmailTemplatesController {
  constructor(private readonly emailTemplatesService: EmailTemplatesService) {}

  @Get('active')
  @Roles(RoleSlug.ADMIN)
  @ApiOperation({ summary: 'List active email templates' })
  findActive() {
    return this.emailTemplatesService.findActive();
  }

  @Post('preview')
  @Roles(RoleSlug.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Preview a template with {{var}} substitution' })
  preview(@Body() dto: PreviewEmailTemplateDto) {
    return this.emailTemplatesService.preview(dto);
  }

  @Post('seed')
  @Roles(RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Upsert default email templates (seed-friendly)' })
  seedDefaults() {
    return this.emailTemplatesService.seedDefaults();
  }

  @Get()
  @Roles(RoleSlug.ADMIN)
  @ApiOperation({ summary: 'List email templates (admin)' })
  findAll(@Query() query: ListEmailTemplatesDto) {
    return this.emailTemplatesService.findAll(query);
  }

  @Get(':id')
  @Roles(RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Get an email template by id (admin)' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.emailTemplatesService.findOne(id);
  }

  @Post()
  @Roles(RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Create an email template (admin)' })
  create(@Body() dto: CreateEmailTemplateDto) {
    return this.emailTemplatesService.create(dto);
  }

  @Patch(':id')
  @Roles(RoleSlug.ADMIN)
  @ApiOperation({ summary: 'Update an email template (admin)' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEmailTemplateDto,
  ) {
    return this.emailTemplatesService.update(id, dto);
  }

  @Delete(':id')
  @Roles(RoleSlug.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete an email template (admin)' })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.emailTemplatesService.remove(id);
  }
}
