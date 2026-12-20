import { UnauthorizedException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { RoleEntity, UserEntity } from '../../core/domain/entities/user.entity';
import { AccountStatus } from '../../core/domain/enums/library.enums';
import { DomainForbiddenException } from '../../core/domain/exceptions/domain.exception';
import { IUserRepository } from '../../core/domain/ports/repository.ports';
import { AuthService } from './auth.service';

describe('AuthService (School LMS)', () => {
  let service: AuthService;
  let userRepo: jest.Mocked<IUserRepository>;
  let prismaMock: any;
  let jwtService: jest.Mocked<JwtService>;
  let eventEmitter: jest.Mocked<EventEmitter2>;

  beforeEach(() => {
    userRepo = {
      findByIdWithRbac: jest.fn(),
      findByEmailOrUsername: jest.fn(),
      saveAuthState: jest.fn().mockResolvedValue(undefined),
    };
    prismaMock = {
      student: { findUnique: jest.fn().mockResolvedValue(null) },
      teacher: { findUnique: jest.fn().mockResolvedValue(null) },
      user: { findUnique: jest.fn(), update: jest.fn() },
    };
    jwtService = {
      sign: jest.fn().mockReturnValue('signed-jwt-token'),
    } as any;
    eventEmitter = { emit: jest.fn() } as any;

    service = new AuthService(userRepo, prismaMock, jwtService, eventEmitter);
  });

  it('rejects locked users even with valid credentials (BR-01)', async () => {
    const hash = await bcrypt.hash('123456', 4);
    const lockedUser = new UserEntity({
      id: 'u-1',
      username: 'hs01',
      email: 'hs01@schoollib.vn',
      fullName: 'Bé An',
      passwordHash: hash,
      status: AccountStatus.LOCKED,
      failedLoginAttempts: 0,
      roles: [new RoleEntity({ id: 'r-1', code: 'STUDENT', name: 'Học sinh', permissions: ['catalog:read'] })],
    });
    userRepo.findByEmailOrUsername.mockResolvedValue(lockedUser);

    await expect(
      service.login({ identifier: 'hs01', password: '123456' }),
    ).rejects.toThrow(DomainForbiddenException);
  });

  it('increments failedLoginAttempts on wrong password', async () => {
    const hash = await bcrypt.hash('123456', 4);
    const activeUser = new UserEntity({
      id: 'u-2',
      username: 'gv01',
      email: 'gv01@schoollib.vn',
      fullName: 'Cô Lan',
      passwordHash: hash,
      status: AccountStatus.ACTIVE,
      failedLoginAttempts: 0,
      roles: [new RoleEntity({ id: 'r-2', code: 'TEACHER', name: 'Giáo viên', permissions: ['catalog:read'] })],
    });
    userRepo.findByEmailOrUsername.mockResolvedValue(activeUser);

    await expect(
      service.login({ identifier: 'gv01@schoollib.vn', password: 'wrong' }),
    ).rejects.toThrow(UnauthorizedException);
    expect(activeUser.failedLoginAttempts).toBe(1);
    expect(userRepo.saveAuthState).toHaveBeenCalledWith(activeUser);
  });

  it('logs in active THPT student and includes gradeLevel and className context', async () => {
    const hash = await bcrypt.hash('123456', 4);
    const activeStudent = new UserEntity({
      id: 'u-3',
      username: 'hs_10a1',
      email: 'student.10a1@schoollib.vn',
      fullName: 'Nguyễn Minh An',
      passwordHash: hash,
      status: AccountStatus.ACTIVE,
      failedLoginAttempts: 1,
      roles: [
        new RoleEntity({
          id: 'r-st',
          code: 'STUDENT',
          name: 'Học sinh',
          permissions: ['catalog:read', 'borrow-request:create'],
        }),
      ],
    });
    userRepo.findByEmailOrUsername.mockResolvedValue(activeStudent);
    prismaMock.student.findUnique.mockResolvedValue({
      studentCode: 'HS-10A1-01',
      libraryCardNumber: 'LIB-HS-2026-0001',
      cardStatus: 'ACTIVE',
      deletedAt: null,
      schoolClass: {
        name: '10A1',
        gradeLevel: 10,
        academicYear: { name: '2025-2026' },
      },
    });

    const res = await service.login({ identifier: 'hs_10a1', password: '123456' });
    expect(res.accessToken).toBe('signed-jwt-token');
    expect(res.user.className).toBe('10A1');
    expect(res.user.gradeLevel).toBe(10);
    expect(res.user.roles).toEqual(['STUDENT']);
    expect(activeStudent.failedLoginAttempts).toBe(0);
  });
});
