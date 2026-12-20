import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EducationLevel, ReaderCardStatus, UserStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { SchoolClassEntity } from '../../core/domain/entities/academic.entity';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import {
  BulkImportStudentsDto,
  CreateAcademicYearDto,
  CreateSchoolClassDto,
  CreateStudentDto,
  CreateTeacherDto,
  UpdateStudentDto,
  UpdateTeacherDto,
} from './dto/academic.dto';

@Injectable()
export class AcademicService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idFactory: DomainIdFactory,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async listAcademicYears() {
    return this.prisma.academicYear.findMany({
      include: { _count: { select: { classes: true } } },
      orderBy: { startDate: 'desc' },
    });
  }

  async createAcademicYear(dto: CreateAcademicYearDto, actor: AuthenticatedUser) {
    const start = new Date(dto.startDate);
    const end = new Date(dto.endDate);
    if (end <= start) {
      throw new BadRequestException('Ngày kết thúc năm học phải sau ngày bắt đầu.');
    }

    const created = await this.prisma.$transaction(async (tx) => {
      if (dto.isActive) {
        await tx.academicYear.updateMany({
          where: { isActive: true },
          data: { isActive: false },
        });
      }
      return tx.academicYear.create({
        data: {
          code: dto.code.trim(),
          name: dto.name.trim(),
          startDate: start,
          endDate: end,
          isActive: dto.isActive ?? false,
        },
      });
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('ACADEMIC_YEAR_CREATE', 'AcademicYear', created.id, actor.id, actor.email, null, {
        code: created.code,
      }),
    );

    return created;
  }

  async activateAcademicYear(id: string, actor: AuthenticatedUser) {
    const existing = await this.prisma.academicYear.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy năm học.');

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.academicYear.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      });
      return tx.academicYear.update({
        where: { id },
        data: { isActive: true },
      });
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('ACADEMIC_YEAR_ACTIVATE', 'AcademicYear', id, actor.id, actor.email, null, {
        code: updated.code,
      }),
    );
    return updated;
  }

  async listClasses(academicYearId?: string, educationLevel?: EducationLevel) {
    return this.prisma.schoolClass.findMany({
      where: {
        deletedAt: null,
        ...(academicYearId ? { academicYearId } : {}),
        ...(educationLevel ? { educationLevel } : {}),
      },
      include: {
        academicYear: true,
        homeroomTeacher: { include: { user: { select: { fullName: true } } } },
        _count: { select: { students: true } },
      },
      orderBy: [{ gradeLevel: 'asc' }, { name: 'asc' }],
    });
  }

  async createClass(dto: CreateSchoolClassDto, actor: AuthenticatedUser) {
    const derivedStage = SchoolClassEntity.deriveEducationStage(dto.gradeLevel);
    const year = await this.prisma.academicYear.findUnique({
      where: { id: dto.academicYearId },
    });
    if (!year) throw new NotFoundException('Năm học không tồn tại.');

    const created = await this.prisma.schoolClass.create({
      data: {
        academicYearId: dto.academicYearId,
        name: dto.name.trim(),
        gradeLevel: dto.gradeLevel,
        educationLevel: derivedStage as EducationLevel,
        homeroomTeacherId: dto.homeroomTeacherId ?? null,
      },
      include: { academicYear: true },
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('SCHOOL_CLASS_CREATE', 'SchoolClass', created.id, actor.id, actor.email, null, {
        name: created.name,
        gradeLevel: created.gradeLevel,
      }),
    );
    return created;
  }

  async listStudents(query?: string, schoolClassId?: string, educationLevel?: EducationLevel) {
    const clean = query?.trim();
    return this.prisma.student.findMany({
      where: {
        deletedAt: null,
        ...(schoolClassId ? { schoolClassId } : {}),
        ...(educationLevel ? { schoolClass: { educationLevel } } : {}),
        ...(clean
          ? {
              OR: [
                { studentCode: { contains: clean, mode: 'insensitive' } },
                { libraryCardNumber: { contains: clean, mode: 'insensitive' } },
                { user: { fullName: { contains: clean, mode: 'insensitive' } } },
                { user: { email: { contains: clean, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        user: { select: { id: true, username: true, email: true, fullName: true, status: true } },
        schoolClass: { include: { academicYear: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createStudent(dto: CreateStudentDto, actor: AuthenticatedUser) {
    const email = dto.email.trim().toLowerCase();
    const schoolClass = await this.prisma.schoolClass.findUnique({
      where: { id: dto.schoolClassId },
    });
    if (!schoolClass || schoolClass.deletedAt) {
      throw new NotFoundException('Không tìm thấy lớp học hợp lệ.');
    }

    const dup = await this.prisma.user.findUnique({ where: { email } });
    if (dup) throw new ConflictException(`Email ${email} đã tồn tại.`);

    const role = await this.prisma.role.findUnique({ where: { code: 'STUDENT' } });
    if (!role) throw new NotFoundException('Chưa khởi tạo vai trò STUDENT.');

    const username =
      dto.username?.trim().toLowerCase() ||
      `${email.split('@')[0].slice(0, 32)}_${Math.floor(100 + Math.random() * 900)}`;
    const passwordHash = await bcrypt.hash(dto.password || '123456', 10);
    const studentCode = dto.studentCode?.trim() || this.idFactory.createCode('HS');
    const cardNumber =
      dto.libraryCardNumber?.trim().toUpperCase() ||
      this.idFactory.createLibraryCardNumber('STUDENT').getValue();

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username,
          email,
          fullName: dto.fullName.trim(),
          passwordHash,
          status: UserStatus.ACTIVE,
        },
      });
      await tx.userRole.create({
        data: { userId: user.id, roleId: role.id, assignedBy: actor.id },
      });
      return tx.student.create({
        data: {
          userId: user.id,
          schoolClassId: dto.schoolClassId,
          studentCode,
          libraryCardNumber: cardNumber,
          cardStatus: ReaderCardStatus.ACTIVE,
          dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
          gender: dto.gender,
          guardianName: dto.guardianName,
          guardianPhone: dto.guardianPhone,
        },
        include: {
          user: { select: { id: true, username: true, email: true, fullName: true, status: true } },
          schoolClass: { include: { academicYear: true } },
        },
      });
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('STUDENT_CREATE', 'Student', created.id, actor.id, actor.email, null, {
        studentCode,
        schoolClassId: dto.schoolClassId,
      }),
    );

    return created;
  }

  async bulkImportStudents(dto: BulkImportStudentsDto, actor: AuthenticatedUser) {
    const schoolClass = await this.prisma.schoolClass.findUnique({
      where: { id: dto.schoolClassId },
      include: { academicYear: true },
    });
    if (!schoolClass || schoolClass.deletedAt) {
      throw new NotFoundException('Lớp học đích không tồn tại.');
    }

    const role = await this.prisma.role.findUnique({ where: { code: 'STUDENT' } });
    if (!role) throw new NotFoundException('Chưa khởi tạo vai trò STUDENT.');

    const defaultHash = await bcrypt.hash(dto.defaultPassword || '123456', 10);
    const createdStudents: any[] = [];
    const skippedEmails: string[] = [];

    await this.prisma.$transaction(async (tx) => {
      for (let i = 0; i < dto.students.length; i++) {
        const row = dto.students[i];
        const email = row.email.trim().toLowerCase();
        const exists = await tx.user.findUnique({ where: { email } });
        if (exists) {
          skippedEmails.push(email);
          continue;
        }

        const studentCode =
          row.studentCode?.trim() || `${this.idFactory.createCode('HS')}-${i + 1}`;
        const cardNumber = this.idFactory.createLibraryCardNumber('STUDENT').getValue();
        const username = `${email.split('@')[0].slice(0, 30)}_${Math.floor(100 + Math.random() * 900)}`;

        const user = await tx.user.create({
          data: {
            username,
            email,
            fullName: row.fullName.trim(),
            passwordHash: defaultHash,
            status: UserStatus.ACTIVE,
          },
        });
        await tx.userRole.create({
          data: { userId: user.id, roleId: role.id, assignedBy: actor.id },
        });
        const st = await tx.student.create({
          data: {
            userId: user.id,
            schoolClassId: schoolClass.id,
            studentCode,
            libraryCardNumber: cardNumber,
            cardStatus: ReaderCardStatus.ACTIVE,
            dateOfBirth: row.dateOfBirth ? new Date(row.dateOfBirth) : null,
            gender: row.gender,
            guardianName: row.guardianName,
            guardianPhone: row.guardianPhone,
          },
          include: {
            user: { select: { id: true, email: true, fullName: true } },
          },
        });
        createdStudents.push(st);
      }
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('STUDENT_BULK_IMPORT', 'SchoolClass', schoolClass.id, actor.id, actor.email, null, {
        className: schoolClass.name,
        createdCount: createdStudents.length,
        skippedCount: skippedEmails.length,
      }),
    );

    return {
      schoolClass: schoolClass.name,
      createdCount: createdStudents.length,
      skippedEmails,
      students: createdStudents,
    };
  }

  async updateStudent(id: string, dto: UpdateStudentDto, actor: AuthenticatedUser) {
    const existing = await this.prisma.student.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('Không tìm thấy hồ sơ học sinh.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.fullName) {
        await tx.user.update({
          where: { id: existing.userId },
          data: { fullName: dto.fullName.trim() },
        });
      }
      return tx.student.update({
        where: { id },
        data: {
          ...(dto.schoolClassId ? { schoolClassId: dto.schoolClassId } : {}),
          ...(dto.cardStatus ? { cardStatus: dto.cardStatus } : {}),
          ...(dto.guardianName !== undefined ? { guardianName: dto.guardianName } : {}),
          ...(dto.guardianPhone !== undefined ? { guardianPhone: dto.guardianPhone } : {}),
        },
        include: {
          user: { select: { id: true, username: true, email: true, fullName: true, status: true } },
          schoolClass: { include: { academicYear: true } },
        },
      });
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('STUDENT_UPDATE', 'Student', id, actor.id, actor.email, null, dto as Record<string, unknown>),
    );
    return updated;
  }

  async listTeachers(query?: string) {
    const clean = query?.trim();
    return this.prisma.teacher.findMany({
      where: {
        deletedAt: null,
        ...(clean
          ? {
              OR: [
                { teacherCode: { contains: clean, mode: 'insensitive' } },
                { libraryCardNumber: { contains: clean, mode: 'insensitive' } },
                { department: { contains: clean, mode: 'insensitive' } },
                { user: { fullName: { contains: clean, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        user: { select: { id: true, username: true, email: true, fullName: true, status: true } },
        homeroomClasses: { where: { deletedAt: null }, select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createTeacher(dto: CreateTeacherDto, actor: AuthenticatedUser) {
    const email = dto.email.trim().toLowerCase();
    const dup = await this.prisma.user.findUnique({ where: { email } });
    if (dup) throw new ConflictException(`Email ${email} đã tồn tại.`);

    const role = await this.prisma.role.findUnique({ where: { code: 'TEACHER' } });
    if (!role) throw new NotFoundException('Chưa khởi tạo vai trò TEACHER.');

    const username =
      dto.username?.trim().toLowerCase() ||
      `${email.split('@')[0].slice(0, 32)}_${Math.floor(100 + Math.random() * 900)}`;
    const passwordHash = await bcrypt.hash(dto.password || '123456', 10);
    const teacherCode = dto.teacherCode?.trim() || this.idFactory.createCode('GV');
    const cardNumber = this.idFactory.createLibraryCardNumber('TEACHER').getValue();

    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username,
          email,
          fullName: dto.fullName.trim(),
          passwordHash,
          status: UserStatus.ACTIVE,
        },
      });
      await tx.userRole.create({
        data: { userId: user.id, roleId: role.id, assignedBy: actor.id },
      });
      return tx.teacher.create({
        data: {
          userId: user.id,
          teacherCode,
          libraryCardNumber: cardNumber,
          department: dto.department,
          phone: dto.phone,
          cardStatus: ReaderCardStatus.ACTIVE,
        },
        include: {
          user: { select: { id: true, username: true, email: true, fullName: true, status: true } },
        },
      });
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('TEACHER_CREATE', 'Teacher', created.id, actor.id, actor.email, null, {
        teacherCode,
      }),
    );
    return created;
  }

  async updateTeacher(id: string, dto: UpdateTeacherDto, actor: AuthenticatedUser) {
    const existing = await this.prisma.teacher.findUnique({ where: { id } });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('Không tìm thấy hồ sơ giáo viên.');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.fullName) {
        await tx.user.update({
          where: { id: existing.userId },
          data: { fullName: dto.fullName.trim() },
        });
      }
      return tx.teacher.update({
        where: { id },
        data: {
          ...(dto.department !== undefined ? { department: dto.department } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
          ...(dto.cardStatus ? { cardStatus: dto.cardStatus } : {}),
        },
        include: {
          user: { select: { id: true, username: true, email: true, fullName: true, status: true } },
        },
      });
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('TEACHER_UPDATE', 'Teacher', id, actor.id, actor.email, null, dto as Record<string, unknown>),
    );
    return updated;
  }
}
