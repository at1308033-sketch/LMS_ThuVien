import { Module } from '@nestjs/common';
import { BooksController } from './books.controller';
import { BooksService } from './books.service';
import { BOOK_REPOSITORY } from './repositories/book.repository.interface';
import { PrismaBookRepository } from './repositories/prisma-book.repository';

@Module({
  controllers: [BooksController],
  providers: [
    BooksService,
    {
      provide: BOOK_REPOSITORY,
      useClass: PrismaBookRepository,
    },
  ],
  exports: [BooksService, BOOK_REPOSITORY],
})
export class BooksModule {}
