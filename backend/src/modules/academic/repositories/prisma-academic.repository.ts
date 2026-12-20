import { Injectable } from '@nestjs/common';
import {
  AcademicYearEntity,
  IBorrowerProfile,
  StudentEntity,
  TeacherEntity,
} from '../../../core/domain/entities/academic.entity';
import {
  AccountStatus,
  ReaderCardStatus,
} from '../../../core/domain/enums/library.enums';
import {
  IAcademicRepository,
  TransactionContext,
} from '../../../core/domain/ports/repository.ports';
import { LibraryCardNumber } from '../../../core/domain/value-objects/library-identifiers.vo';
import { resolvePrismaClient } from '../../../core/infrastructure/prisma-unit-of-work';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class PrismaAcademicRepository implements IAcademicRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findBorrowerProfileByUserId(
    userId: string,
    tx?: TransactionContext,
  ): Promise<IBorrowerProfile | null> {
    const client = resolvePrismaClient(this.prisma, tx);

    const student = await client.student.findUnique({
      where: { userId },
      include: {
        user: true,
        schoolClass: { include: { academicYear: true } },
      },
    });
    if (student && !student.deletedAt) {
      return new StudentEntity({
        id: student.id,
        userId: student.userId,
        fullName: student.user.fullName,
        accountStatus: student.user.deletedAt
          ? AccountStatus.INACTIVE
          : (student.user.status as AccountStatus),
        schoolClassId: student.schoolClassId,
        className: student.schoolClass.name,
        gradeLevel: student.schoolClass.gradeLevel,
        academicYearActive:
          !student.schoolClass.deletedAt && student.schoolClass.academicYear.isActive,
        studentCode: student.studentCode,
        cardNumber: new LibraryCardNumber(student.libraryCardNumber),
        cardStatus: student.cardStatus as ReaderCardStatus,
        deletedAt: student.deletedAt,
      });
    }

    const teacher = await client.teacher.findUnique({
      where: { userId },
      include: { user: true },
    });
    if (teacher && !teacher.deletedAt) {
      return new TeacherEntity({
        id: teacher.id,
        userId: teacher.userId,
        fullName: teacher.user.fullName,
        accountStatus: teacher.user.deletedAt
          ? AccountStatus.INACTIVE
          : (teacher.user.status as AccountStatus),
        teacherCode: teacher.teacherCode,
        department: teacher.department,
        cardNumber: new LibraryCardNumber(teacher.libraryCardNumber),
        cardStatus: teacher.cardStatus as ReaderCardStatus,
        deletedAt: teacher.deletedAt,
      });
    }

    return null;
  }

  async findActiveAcademicYear(
    tx?: TransactionContext,
  ): Promise<AcademicYearEntity | null> {
    const client = resolvePrismaClient(this.prisma, tx);
    const row = await client.academicYear.findFirst({ where: { isActive: true } });
    if (!row) return null;
    return new AcademicYearEntity({
      id: row.id,
      code: row.code,
      name: row.name,
      startDate: row.startDate,
      endDate: row.endDate,
      isActive: row.isActive,
    });
  }
}
