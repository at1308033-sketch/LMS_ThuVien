import { Module } from '@nestjs/common';
import { BOOK_COPY_REPOSITORY } from '../../core/domain/ports/repository.ports';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';
import { PrismaBookCopyRepository } from './repositories/prisma-book-copy.repository';

@Module({
  controllers: [InventoryController],
  providers: [
    InventoryService,
    { provide: BOOK_COPY_REPOSITORY, useClass: PrismaBookCopyRepository },
  ],
  exports: [InventoryService, BOOK_COPY_REPOSITORY],
})
export class InventoryModule {}
