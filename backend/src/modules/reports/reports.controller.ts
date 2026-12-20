import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../core/domain/enums/library.enums';
import { PermissionsRequired } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ReportsService } from './reports.service';

@ApiTags('Dashboard & Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@PermissionsRequired(Permissions.REPORT_READ)
@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Báo cáo tổng quan kho sách, lưu thông, top sách & quá hạn' })
  getOverview() {
    return this.service.getOverview();
  }
}
