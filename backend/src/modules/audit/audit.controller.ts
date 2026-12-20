import {
  Controller,
  Get,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../core/domain/enums/library.enums';
import { PermissionsRequired } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AuditService } from './audit.service';

@ApiTags('Audit & System')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@PermissionsRequired(Permissions.AUDIT_READ)
@Controller('audit')
export class AuditController {
  constructor(private readonly service: AuditService) {}

  @Get('logs')
  @ApiOperation({ summary: 'Nhật ký thao tác hệ thống bất biến (Admin)' })
  listLogs(
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('q') q?: string,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.service.listLogs({ action, entityType, q, limit });
  }

  @Get('snapshot')
  @ApiOperation({ summary: 'Xuất metadata cấu hình hệ thống thư viện (không bao gồm mật khẩu)' })
  exportSnapshot() {
    return this.service.exportSnapshot();
  }
}
