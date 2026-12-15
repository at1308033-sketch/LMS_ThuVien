import {
  ConflictException,
  ForbiddenException,
  HttpException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ReaderStatus, ReaderType, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';

describe('AuthService (UC-01 Security, OTP & Student Registration)', () => {
  let service: AuthService;
  let mockPrisma: any;
  let mockJwt: jest.Mocked<JwtService>;
  let mockEmitter: jest.Mocked<EventEmitter2>;

  beforeEach(() => {
    delete process.env.SMTP_HOST;
    mockPrisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn(),
      },
      reader: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(async (cb: any) => cb(mockPrisma)),
    };
    mockJwt = {
      signAsync: jest.fn().mockResolvedValue('mock-jwt-token'),
      verifyAsync: jest.fn(),
    } as any;
    mockEmitter = { emit: jest.fn() } as any;
    service = new AuthService(mockPrisma, mockJwt, mockEmitter);
  });

  it('locks account for 15 minutes after 5 consecutive failed logins', async () => {
    for (let i = 0; i < 4; i++) {
      await expect(
        service.login({ email: 'test@library.vn', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);
    }

    await expect(
      service.login({ email: 'test@library.vn', password: 'wrong' }),
    ).rejects.toThrow(HttpException);

    try {
      await service.login({ email: 'test@library.vn', password: 'wrong' });
      fail('Should have thrown lockout HttpException');
    } catch (err: any) {
      expect(err.getStatus()).toBe(429);
    }
  });

  it('blocks login when user account is locked (isActive = false)', async () => {
    const hash = await bcrypt.hash('123456', 4);
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 10,
      name: 'Locked Student',
      email: 'locked@hcmute.edu.vn',
      passwordHash: hash,
      role: UserRole.STUDENT,
      isActive: false,
      reader: null,
    });

    await expect(
      service.login({ email: 'locked@hcmute.edu.vn', password: '123456' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('registers a new university student atomically with Reader card and JWT', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.reader.findFirst.mockResolvedValue(null);
    mockPrisma.reader.create.mockResolvedValue({
      id: 'RD-9999',
      name: 'Nguyễn Văn Minh',
      card: 'LIB-2026-888',
      studentCode: '22110447',
      faculty: 'Công nghệ Thông tin',
      phone: '0909123456',
      email: 'minh@hcmute.edu.vn',
      type: ReaderType.STUDENT,
      status: ReaderStatus.ACTIVE,
    });
    mockPrisma.user.create.mockResolvedValue({
      id: 20,
      name: 'Nguyễn Văn Minh',
      email: 'minh@hcmute.edu.vn',
      role: UserRole.STUDENT,
      isActive: true,
      readerId: 'RD-9999',
    });

    const result = await service.registerStudent({
      name: 'Nguyễn Văn Minh',
      email: 'minh@hcmute.edu.vn',
      password: 'password123',
      phone: '0909123456',
      studentCode: '22110447',
      faculty: 'Công nghệ Thông tin',
    });

    expect(result.role).toBe('student');
    expect(result.readerCard).toBe('LIB-2026-888');
    expect(result.studentCode).toBe('22110447');
    expect(result.accessToken).toBe('mock-jwt-token');
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(mockEmitter.emit).toHaveBeenCalledTimes(2);
  });

  it('rejects duplicate student registration email with ConflictException', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 1,
      email: 'dup@hcmute.edu.vn',
    });

    await expect(
      service.registerStudent({
        name: 'Dup Student',
        email: 'dup@hcmute.edu.vn',
        password: 'password123',
        phone: '0909000111',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('generates a 6-digit OTP and resets password on valid OTP (UC-01 AF-1)', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 1,
      name: 'Admin',
      email: 'admin@library.vn',
      passwordHash: 'old-hash',
    });
    mockPrisma.user.update = jest.fn().mockResolvedValue({});

    const forgot = await service.forgotPassword({ email: 'admin@library.vn' });
    expect(forgot.demoOtp).toMatch(/^\d{6}$/);

    const reset = await service.resetPassword({
      email: 'admin@library.vn',
      otp: forgot.demoOtp!,
      newPass: 'newpass123',
    });
    expect(reset.message).toContain('thành công');
    expect(mockPrisma.user.update).toHaveBeenCalledTimes(1);
  });
});
