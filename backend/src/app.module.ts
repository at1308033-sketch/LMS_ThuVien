import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { CoreModule } from './core/core.module';
import { AcademicModule } from './modules/academic/academic.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { BorrowingModule } from './modules/borrowing/borrowing.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PolicyModule } from './modules/policy/policy.module';
import { ReportsModule } from './modules/reports/reports.module';
import { UsersRbacModule } from './modules/users-rbac/users-rbac.module';
import { PrismaModule } from './prisma/prisma.module';

@Controller()
class RootController {
  @Get()
  root() {
    return {
      ok: true,
      app: 'School Library Management System API (Tiểu học & THCS)',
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
      app: 'School Library Management System API (Tiểu học & THCS)',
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
    UsersRbacModule,
    AcademicModule,
    PolicyModule,
    CatalogModule,
    InventoryModule,
    BorrowingModule,
    NotificationsModule,
    ReportsModule,
    AuditModule,
  ],
  controllers: [RootController, HealthController],
})
export class AppModule {}
