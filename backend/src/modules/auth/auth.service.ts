import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { NotificationType } from '../../core/domain/enums/library.enums';
import {
  IUserRepository,
  USER_REPOSITORY,
} from '../../core/domain/ports/repository.ports';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { NotificationDispatcherService } from '../../core/strategies/notification-channel.strategy';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  ResetPasswordDto,
  UpdateProfileDto,
} from './dto/auth.dto';

const MAX_FAILED_ATTEMPTS = 5;
const OTP_TTL_MS = 10 * 60 * 1000;

@Injectable()
export class AuthService {
  private readonly otpStore = new Map<string, { otp: string; expiresAt: number }>();

  constructor(
    @Inject(USER_REPOSITORY) private readonly userRepo: IUserRepository,
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly eventEmitter: EventEmitter2,
    private readonly notificationDispatcher?: NotificationDispatcherService,
  ) {}

  async login(dto: LoginDto) {
    const rawIdentifier = (dto.identifier ?? dto.email ?? '').trim();
    if (!rawIdentifier) {
      throw new BadRequestException('Vui lòng nhập email hoặc tên đăng nhập.');
    }

    const userEntity = await this.userRepo.findByEmailOrUsername(rawIdentifier);
    if (!userEntity) {
      throw new UnauthorizedException('Tài khoản hoặc mật khẩu không đúng.');
    }

    const now = new Date();
    if (userEntity.lockedUntil && userEntity.lockedUntil > now) {
      const minutesLeft = Math.ceil(
        (userEntity.lockedUntil.getTime() - now.getTime()) / 60000,
      );
      throw new HttpException(
        `Tài khoản đang tạm khóa do nhập sai nhiều lần. Vui lòng thử lại sau ${minutesLeft} phút.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Explicit inactive / admin-locked account check before issuing session (BR-01)
    userEntity.assertActive(now);

    const passwordValid = await bcrypt.compare(
      dto.password,
      userEntity.passwordHash,
    );
    if (!passwordValid) {
      userEntity.recordFailedLogin(now, MAX_FAILED_ATTEMPTS, 15);
      await this.userRepo.saveAuthState(userEntity);
      if (userEntity.lockedUntil) {
        throw new HttpException(
          `Nhập sai mật khẩu ${MAX_FAILED_ATTEMPTS} lần liên tiếp. Tài khoản tạm khóa 15 phút.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      const remaining = Math.max(
        0,
        MAX_FAILED_ATTEMPTS - userEntity.failedLoginAttempts,
      );
      throw new UnauthorizedException(
        `Tài khoản hoặc mật khẩu không đúng (còn ${remaining} lần thử).`,
      );
    }

    userEntity.recordSuccessfulLogin(now);
    await this.userRepo.saveAuthState(userEntity);

    const profileSummary = await this.loadBorrowerContext(userEntity.id);
    const roles = userEntity.getRoleCodes();
    const permissions = userEntity.getPermissionCodes();

    const payload = {
      sub: userEntity.id,
      username: userEntity.username,
      email: userEntity.email,
      fullName: userEntity.fullName,
      roles,
      permissions,
      ...profileSummary,
    };

    const accessToken = this.jwtService.sign(payload);

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'AUTH_LOGIN',
        'User',
        userEntity.id,
        userEntity.id,
        userEntity.email,
        null,
        { roles },
      ),
    );

    return {
      accessToken,
      user: {
        id: userEntity.id,
        username: userEntity.username,
        email: userEntity.email,
        fullName: userEntity.fullName,
        avatarUrl: userEntity.avatarUrl ?? null,
        status: userEntity.status,
        roles,
        permissions,
        ...profileSummary,
      },
    };
  }

  private async loadBorrowerContext(userId: string) {
    const [student, teacher] = await Promise.all([
      this.prisma.student.findUnique({
        where: { userId },
        include: { schoolClass: { include: { academicYear: true } } },
      }),
      this.prisma.teacher.findUnique({
        where: { userId },
      }),
    ]);

    if (student && !student.deletedAt) {
      return {
        userKind: 'STUDENT' as const,
        studentCode: student.studentCode,
        cardNumber: student.libraryCardNumber,
        cardStatus: student.cardStatus,
        className: student.schoolClass.name,
        gradeLevel: student.schoolClass.gradeLevel,
        educationLevel: student.schoolClass.educationLevel,
        academicYearName: student.schoolClass.academicYear.name,
        teacherCode: null,
        department: null,
      };
    }

    if (teacher && !teacher.deletedAt) {
      return {
        userKind: 'TEACHER' as const,
        studentCode: null,
        cardNumber: teacher.libraryCardNumber,
        cardStatus: teacher.cardStatus,
        className: null,
        gradeLevel: null,
        educationLevel: null,
        academicYearName: null,
        teacherCode: teacher.teacherCode,
        department: teacher.department,
      };
    }

    return {
      userKind: 'STAFF' as const,
      studentCode: null,
      cardNumber: null,
      cardStatus: null,
      className: null,
      gradeLevel: null,
      educationLevel: null,
      academicYearName: null,
      teacherCode: null,
      department: null,
    };
  }

  async getProfile(userId: string) {
    const userEntity = await this.userRepo.findByIdWithRbac(userId);
    if (!userEntity) {
      throw new NotFoundException('Không tìm thấy tài khoản người dùng.');
    }
    const borrowerCtx = await this.loadBorrowerContext(userEntity.id);
    return {
      id: userEntity.id,
      username: userEntity.username,
      email: userEntity.email,
      fullName: userEntity.fullName,
      avatarUrl: userEntity.avatarUrl ?? null,
      status: userEntity.status,
      roles: userEntity.getRoleCodes(),
      permissions: userEntity.getPermissionCodes(),
      ...borrowerCtx,
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) throw new NotFoundException('Không tìm thấy tài khoản.');

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.fullName ? { fullName: dto.fullName.trim() } : {}),
        ...(dto.avatarUrl !== undefined ? { avatarUrl: dto.avatarUrl } : {}),
      },
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'PROFILE_UPDATE',
        'User',
        userId,
        userId,
        existing.email,
        { fullName: existing.fullName },
        { fullName: dto.fullName ?? existing.fullName },
      ),
    );

    return this.getProfile(userId);
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản.');

    const match = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!match) {
      throw new ForbiddenException('Mật khẩu hiện tại không chính xác.');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('PASSWORD_CHANGE', 'User', userId, userId, user.email),
    );

    return { ok: true, message: 'Đổi mật khẩu thành công.' };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      return {
        ok: true,
        message: 'Nếu email tồn tại trong hệ thống, mã OTP đặt lại mật khẩu đã được gửi.',
      };
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    this.otpStore.set(email, { otp, expiresAt: Date.now() + OTP_TTL_MS });

    await this.notificationDispatcher?.dispatch(['in_app', 'email'], {
      userId: user.id,
      title: 'Mã OTP đặt lại mật khẩu',
      message: `Mã xác thực OTP của bạn là ${otp} (hiệu lực 10 phút).`,
      type: NotificationType.INFO,
      eventType: 'PASSWORD_RESET_OTP',
      recipientEmail: user.email,
    });

    const isDev = process.env.NODE_ENV !== 'production';
    return {
      ok: true,
      message: 'Mã OTP đặt lại mật khẩu đã được tạo.',
      ...(isDev ? { devOtpPreview: otp } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const email = dto.email.trim().toLowerCase();
    const entry = this.otpStore.get(email);
    if (!entry || entry.expiresAt < Date.now() || entry.otp !== dto.otp.trim()) {
      throw new BadRequestException('Mã OTP không hợp lệ hoặc đã hết hạn.');
    }

    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new NotFoundException('Tài khoản không tồn tại.');

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
    });
    this.otpStore.delete(email);

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('PASSWORD_RESET', 'User', user.id, user.id, user.email),
    );

    return { ok: true, message: 'Đặt lại mật khẩu thành công.' };
  }
}
