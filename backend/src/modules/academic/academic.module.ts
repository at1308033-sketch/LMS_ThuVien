import { Module } from '@nestjs/common';
import { ACADEMIC_REPOSITORY } from '../../core/domain/ports/repository.ports';
import { AcademicController } from './academic.controller';
import { AcademicService } from './academic.service';
import { PrismaAcademicRepository } from './repositories/prisma-academic.repository';

@Module({
  controllers: [AcademicController],
  providers: [
    AcademicService,
    { provide: ACADEMIC_REPOSITORY, useClass: PrismaAcademicRepository },
  ],
  exports: [AcademicService, ACADEMIC_REPOSITORY],
})
export class AcademicModule {}
