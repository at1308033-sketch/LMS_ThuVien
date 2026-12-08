import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('YOUR_PASSWORD')) {
      this.logger.warn(
        'DATABASE_URL is not configured with a live NeonDB connection yet. Configure backend/.env before making DB requests.',
      );
      return;
    }
    // Lazy connect avoids blocking serverless cold starts on non-DB routes like /api/health
    this.logger.log('PrismaClient initialized for NeonDB (PostgreSQL)');
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
