import { HttpException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AuthService } from './auth.service';

describe('AuthService (UC-01 Brute-force protection)', () => {
  let service: AuthService;
  let mockPrisma: any;
  let mockJwt: jest.Mocked<JwtService>;
  let mockEmitter: jest.Mocked<EventEmitter2>;

  beforeEach(() => {
    delete process.env.SMTP_HOST;
    mockPrisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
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

    // 5th failed attempt triggers 429 lockout
    await expect(
      service.login({ email: 'test@library.vn', password: 'wrong' }),
    ).rejects.toThrow(HttpException);

    // 6th attempt stays locked
    try {
      await service.login({ email: 'test@library.vn', password: 'wrong' });
      fail('Should have thrown lockout HttpException');
    } catch (err: any) {
      expect(err.getStatus()).toBe(429);
    }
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
