import { Module } from '@nestjs/common';
import { BOOK_CATALOG_REPOSITORY } from '../../core/domain/ports/repository.ports';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { PrismaBookCatalogRepository } from './repositories/prisma-book-catalog.repository';

@Module({
  controllers: [CatalogController],
  providers: [
    CatalogService,
    { provide: BOOK_CATALOG_REPOSITORY, useClass: PrismaBookCatalogRepository },
  ],
  exports: [CatalogService, BOOK_CATALOG_REPOSITORY],
})
export class CatalogModule {}
