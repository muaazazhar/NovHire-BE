import { Controller, Get, NotFoundException, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions, Roles } from '../../common/decorators';
import { PermissionSlug, RoleSlug } from '../../common/enums';
import { AuditLogsService } from './audit-logs.service';
import { ListAuditLogsDto } from './dto';

@ApiTags('Audit Logs')
@ApiBearerAuth()
@Roles(RoleSlug.ADMIN)
@RequirePermissions(PermissionSlug.AUDIT_READ)
@Controller('audit-logs')
export class AuditLogsController {
  constructor(private readonly auditLogsService: AuditLogsService) {}

  @Get()
  @ApiOperation({ summary: 'List audit logs with filters (admin)' })
  findAll(@Query() query: ListAuditLogsDto) {
    return this.auditLogsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an audit log by id (admin)' })
  async findOne(@Param('id', ParseUUIDPipe) id: string) {
    const log = await this.auditLogsService.findOne(id);
    if (!log) throw new NotFoundException('Audit log not found');
    return log;
  }
}
