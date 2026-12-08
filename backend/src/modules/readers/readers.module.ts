import { Module } from '@nestjs/common';
import { ReadersController } from './readers.controller';
import { ReadersService } from './readers.service';
import { READER_REPOSITORY } from './repositories/reader.repository.interface';
import { PrismaReaderRepository } from './repositories/prisma-reader.repository';

@Module({
  controllers: [ReadersController],
  providers: [
    ReadersService,
    {
      provide: READER_REPOSITORY,
      useClass: PrismaReaderRepository,
    },
  ],
  exports: [ReadersService, READER_REPOSITORY],
})
export class ReadersModule {}
