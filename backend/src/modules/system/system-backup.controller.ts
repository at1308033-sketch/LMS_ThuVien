import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import { SystemBackupService } from './system-backup.service';

@ApiTags('System Backup & Restore (Admin/IT)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('system')
export class SystemBackupController {
  constructor(private readonly systemService: SystemBackupService) {}

  @Get('stats')
  getStats() {
    return this.systemService.getStats();
  }

  @Get('backup')
  backup(@CurrentUser() user?: AuthenticatedUser) {
    return this.systemService.createBackup(user);
  }

  @Post('restore')
  restore(@Body() payload: any, @CurrentUser() user?: AuthenticatedUser) {
    return this.systemService.restoreBackup(payload, user);
  }
}
