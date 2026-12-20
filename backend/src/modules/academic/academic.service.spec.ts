import { BadRequestException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DomainValidationException } from '../../core/domain/exceptions/domain.exception';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import { AcademicService } from './academic.service';

describe('AcademicService (School Years, Classes & Bulk Import)', () => {
  const actor: any = {
    id: 'admin-1',
    username: 'admin',
    email: 'admin@schoollib.vn',
    fullName: 'Admin',
    roles: ['ADMIN'],
    permissions: ['academic:manage'],
  };

  let prismaMock: any;
  let service: AcademicService;

  beforeEach(() => {
    prismaMock = {
      academicYear: {
        findUnique: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      schoolClass: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      role: { findUnique: jest.fn() },
      user: { findUnique: jest.fn(), create: jest.fn() },
      userRole: { create: jest.fn() },
      student: { create: jest.fn() },
      $transaction: jest.fn((cb) => cb(prismaMock)),
    };
    service = new AcademicService(
      prismaMock,
      new DomainIdFactory(),
      { emit: jest.fn() } as unknown as EventEmitter2,
    );
  });

  it('rejects invalid academic year dates where endDate <= startDate', async () => {
    await expect(
      service.createAcademicYear(
        {
          code: '2026-2027',
          name: 'Bad year',
          startDate: '2026-09-01',
          endDate: '2026-08-01',
        },
        actor,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('accepts THPT grades 10-12 and rejects out-of-range grades', async () => {
    prismaMock.academicYear.findUnique.mockResolvedValue({ id: 'ay-1' });
    prismaMock.schoolClass.create.mockImplementation(async ({ data }: any) => ({
      id: 'cls-1',
      ...data,
    }));

    const cls = await service.createClass(
      { academicYearId: 'ay-1', name: '10A1', gradeLevel: 10 },
      actor,
    );
    expect(cls.gradeLevel).toBe(10);

    await expect(
      service.createClass(
        { academicYearId: 'ay-1', name: '9A', gradeLevel: 9 },
        actor,
      ),
    ).rejects.toThrow(DomainValidationException);

    await expect(
      service.createClass(
        { academicYearId: 'ay-1', name: '13A', gradeLevel: 13 },
        actor,
      ),
    ).rejects.toThrow(DomainValidationException);
  });

  it('skips duplicate emails and imports valid students cleanly in bulkImportStudents', async () => {
    prismaMock.schoolClass.findUnique.mockResolvedValue({
      id: 'cls-10a1',
      name: '10A1',
      deletedAt: null,
      academicYear: { name: '2025-2026' },
    });
    prismaMock.role.findUnique.mockResolvedValue({ id: 'role-student' });
    prismaMock.user.findUnique
      .mockResolvedValueOnce({ id: 'existing-user' })
      .mockResolvedValueOnce(null);
    prismaMock.user.create.mockResolvedValue({ id: 'u-new' });
    prismaMock.student.create.mockResolvedValue({
      id: 'st-new',
      studentCode: 'HS-10A1-002',
    });

    const result = await service.bulkImportStudents(
      {
        schoolClassId: 'cls-10a1',
        students: [
          { fullName: 'Trùng Email', email: 'dup@schoollib.vn' },
          { fullName: 'Học Sinh Mới', email: 'new@schoollib.vn', studentCode: 'HS-10A1-002' },
        ],
      },
      actor,
    );

    expect(result.createdCount).toBe(1);
    expect(result.skippedEmails).toEqual(['dup@schoollib.vn']);
  });
});
