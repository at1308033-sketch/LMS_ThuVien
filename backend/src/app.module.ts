import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { PrismaModule } from './prisma/prisma.module';
import { CoreModule } from './core/core.module';
import { AuthModule } from './modules/auth/auth.module';
import { BooksModule } from './modules/books/books.module';
import { ReadersModule } from './modules/readers/readers.module';
import { LoansModule } from './modules/loans/loans.module';
import { FinesModule } from './modules/fines/fines.module';
import { ReservationsModule } from './modules/reservations/reservations.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AuditLogsModule } from './modules/audit-logs/audit-logs.module';
import { ReportsModule } from './modules/reports/reports.module';
import { UsersModule } from './modules/users/users.module';
import { PortalModule } from './modules/portal/portal.module';
import { SystemBackupModule } from './modules/system/system-backup.module';

@Controller()
class RootController {
  @Get()
  root() {
    return {
      ok: true,
      app: 'LMS ThuVien API (NestJS + Prisma + NeonDB)',
      health: '/api/health',
      docs: '/api/docs',
    };
  }
}

@Controller('health')
class HealthController {
  @Get()
  check() {
    return {
      ok: true,
      app: 'LMS ThuVien API (NestJS + Prisma + NeonDB)',
      timestamp: new Date().toISOString(),
    };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    EventEmitterModule.forRoot(),
    PrismaModule,
    CoreModule,
    AuthModule,
    BooksModule,
    ReadersModule,
    LoansModule,
    FinesModule,
    ReservationsModule,
    SuppliersModule,
    NotificationsModule,
    AuditLogsModule,
    ReportsModule,
    UsersModule,
    PortalModule,
    SystemBackupModule,
  ],
  controllers: [RootController, HealthController],
})
export class AppModule {}
