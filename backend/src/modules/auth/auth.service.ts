import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  NotificationType,
  ReaderStatus,
  ReaderType,
  UserRole,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AuditEventPayload,
  DomainEvents,
  NotificationEventPayload,
} from '../../core/events/domain-events';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import {
  ReaderTypeMapper,
  UserRoleMapper,
} from '../../core/mappers/enum-label.mapper';
import { NotificationDispatcherService } from '../../core/strategies/notification-channel.strategy';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  ReaderLoginDto,
  RegisterStudentDto,
  ResetPasswordDto,
  UpdateProfileDto,
} from './dto/auth.dto';
import { AuthenticatedUser } from './decorators/current-user.decorator';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;

@Injectable()
export class AuthService {
  private readonly failedAttempts = new Map<
    string,
    { count: number; lockedUntil: number | null }
  >();
  private readonly otpStore = new Map<
    string,
    { otp: string; expiresAt: number }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly eventEmitter: EventEmitter2,
    private readonly notificationDispatcher?: NotificationDispatcherService,
    private readonly idFactory?: DomainIdFactory,
  ) {}

  async login(dto: LoginDto) {
    const emailKey = dto.email.trim().toLowerCase();
    const record = this.failedAttempts.get(emailKey);
    const now = Date.now();

    if (record?.lockedUntil && record.lockedUntil > now) {
      const minutesLeft = Math.ceil((record.lockedUntil - now) / 60000);
      throw new HttpException(
        `Tài khoản tạm khóa do nhập sai mật khẩu quá ${MAX_FAILED_ATTEMPTS} lần. Vui lòng thử lại sau ${minutesLeft} phút.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim() },
      include: { reader: true },
    });

    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      const nextCount = (record?.count ?? 0) + 1;
      const lockedUntil =
        nextCount >= MAX_FAILED_ATTEMPTS ? now + LOCK_DURATION_MS : null;
      this.failedAttempts.set(emailKey, { count: nextCount, lockedUntil });

      if (lockedUntil) {
        throw new HttpException(
          `Nhập sai mật khẩu ${MAX_FAILED_ATTEMPTS} lần liên tiếp. Tài khoản bị tạm khóa 15 phút.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw new UnauthorizedException(
        `Email hoặc mật khẩu không đúng (còn ${MAX_FAILED_ATTEMPTS - nextCount} lần thử).`,
      );
    }

    if (
      user.isActive === false ||
      (user.role === UserRole.STUDENT &&
        user.reader?.status === ReaderStatus.LOCKED)
    ) {
      throw new ForbiddenException(
        'Tài khoản của bạn hiện đang bị khóa. Vui lòng liên hệ quản trị viên hoặc thủ thư.',
      );
    }

    this.failedAttempts.delete(emailKey);

    const role = UserRoleMapper.toLabel(user.role);
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      name: user.name,
      role,
      roleEnum: user.role,
      ...(user.reader
        ? { readerId: user.reader.id, readerCard: user.reader.card }
        : {}),
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Đăng nhập',
        `Tài khoản: ${user.email} (${role})`,
        user.name,
        user.email,
        user.id,
      ),
    );

    return {
      accessToken,
      id: user.id,
      email: user.email,
      name: user.name,
      role,
      ...(user.reader
        ? {
            readerId: user.reader.id,
            readerCard: user.reader.card,
            studentCode: user.reader.studentCode,
            faculty: user.reader.faculty,
            readerType: ReaderTypeMapper.toLabel(user.reader.type),
          }
        : {}),
    };
  }

  /**
   * Self-Registration for University Students:
   * Atomically creates (or links) a STUDENT Reader card + User account with password & returns JWT.
   */
  async registerStudent(dto: RegisterStudentDto) {
    const email = dto.email.trim().toLowerCase();
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });
    if (existingUser) {
      throw new ConflictException(
        `Email ${email} đã được đăng ký tài khoản trong hệ thống.`,
      );
    }

    const idGen = this.idFactory ?? new DomainIdFactory();
    const passwordHash = await bcrypt.hash(dto.password, 10);

    const { user, reader } = await this.prisma.$transaction(async (tx) => {
      let linkedReader = await tx.reader.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
      });

      if (linkedReader) {
        linkedReader = await tx.reader.update({
          where: { id: linkedReader.id },
          data: {
            name: dto.name.trim(),
            phone: dto.phone.trim(),
            type: ReaderType.STUDENT,
            ...(dto.studentCode?.trim()
              ? { studentCode: dto.studentCode.trim() }
              : {}),
            ...(dto.faculty?.trim() ? { faculty: dto.faculty.trim() } : {}),
          },
        });
      } else {
        linkedReader = await tx.reader.create({
          data: {
            id: idGen.createId('RD'),
            name: dto.name.trim(),
            card: idGen.createLibraryCardNumber(),
            studentCode: dto.studentCode?.trim() || null,
            faculty: dto.faculty?.trim() || null,
            phone: dto.phone.trim(),
            email,
            type: ReaderType.STUDENT,
            status: ReaderStatus.ACTIVE,
          },
        });
      }

      const createdUser = await tx.user.create({
        data: {
          name: dto.name.trim(),
          email,
          passwordHash,
          role: UserRole.STUDENT,
          isActive: true,
          readerId: linkedReader.id,
        },
      });

      return { user: createdUser, reader: linkedReader };
    });

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: 'student',
      roleEnum: UserRole.STUDENT,
      readerId: reader.id,
      readerCard: reader.card,
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Sinh viên đăng ký tài khoản',
        `${user.name} (${user.email}) - Thẻ: ${reader.card}${reader.studentCode ? ` - MSSV: ${reader.studentCode}` : ''}`,
        user.name,
        user.email,
        user.id,
      ),
    );
    this.eventEmitter.emit(
      DomainEvents.NOTIFICATION_CREATED,
      new NotificationEventPayload(
        'Sinh viên mới đăng ký tài khoản',
        `${user.name} (${reader.studentCode || reader.card}) vừa đăng ký tài khoản Cổng Sinh Viên.`,
        NotificationType.INFO,
      ),
    );

    return {
      accessToken,
      id: user.id,
      email: user.email,
      name: user.name,
      role: 'student',
      readerId: reader.id,
      readerCard: reader.card,
      studentCode: reader.studentCode,
      faculty: reader.faculty,
      readerType: ReaderTypeMapper.toLabel(reader.type),
    };
  }

  /**
   * RQ-18 / Persona #2 & #3: Reader Self-Service Portal login using Email + Library Card.
   */
  async readerLogin(dto: ReaderLoginDto) {
    const reader = await this.prisma.reader.findFirst({
      where: {
        email: { equals: dto.email.trim(), mode: 'insensitive' },
        card: { equals: dto.card.trim(), mode: 'insensitive' },
      },
    });

    if (!reader) {
      throw new UnauthorizedException(
        'Email hoặc số thẻ thư viện không đúng. Vui lòng kiểm tra lại.',
      );
    }

    if (reader.status === ReaderStatus.LOCKED) {
      throw new ForbiddenException(
        'Thẻ độc giả của bạn hiện đang bị khóa. Vui lòng liên hệ thủ thư để mở khóa.',
      );
    }

    const accessToken = await this.jwtService.signAsync({
      sub: 0,
      email: reader.email,
      name: reader.name,
      role: 'reader',
      roleEnum: 'READER',
      readerId: reader.id,
      readerCard: reader.card,
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Độc giả đăng nhập',
        `Độc giả ${reader.name} (${reader.card}) truy cập Cổng Độc Giả`,
        reader.name,
        reader.email,
      ),
    );

    return {
      accessToken,
      id: 0,
      readerId: reader.id,
      readerCard: reader.card,
      readerType: ReaderTypeMapper.toLabel(reader.type),
      email: reader.email,
      name: reader.name,
      role: 'reader',
    };
  }

  /**
   * UC-01 AF-1: Forgot Password — generate 6-digit OTP and dispatch via Email strategy.
   */
  async forgotPassword(dto: ForgotPasswordDto) {
    const emailKey = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim() },
    });
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản với email này.');
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    this.otpStore.set(emailKey, { otp, expiresAt: Date.now() + OTP_TTL_MS });
    const otpHash = await bcrypt.hash(otp, 8);
    const challengeToken = await this.jwtService.signAsync(
      { purpose: 'otp-reset', email: emailKey, otpHash },
      { expiresIn: '10m' },
    );

    if (this.notificationDispatcher) {
      await this.notificationDispatcher.dispatch(['email'], {
        title: 'Mã OTP khôi phục mật khẩu — LMS Thư Viện',
        message: `Mã OTP đặt lại mật khẩu của bạn là: ${otp} (hiệu lực 10 phút).`,
        type: NotificationType.INFO,
        recipientEmail: user.email,
      });
    }

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Yêu cầu khôi phục mật khẩu',
        `Đã tạo mã OTP cho tài khoản ${user.email}`,
        user.name,
        user.email,
        user.id,
      ),
    );

    const smtpConfigured = Boolean(process.env.SMTP_HOST?.trim());
    return {
      message: smtpConfigured
        ? 'Mã OTP 6 số đã được gửi đến email của bạn (hiệu lực 10 phút).'
        : 'Chưa cấu hình SMTP — hệ thống hiển thị mã OTP trực tiếp để bạn thử nghiệm.',
      challengeToken,
      ...(smtpConfigured ? {} : { demoOtp: otp }),
    };
  }

  /**
   * UC-01 AF-1: Reset Password using valid OTP (supports stateless Vercel Serverless challengeToken).
   */
  async resetPassword(dto: ResetPasswordDto) {
    const emailKey = dto.email.trim().toLowerCase();

    if (dto.challengeToken) {
      let decoded: any;
      try {
        decoded = await this.jwtService.verifyAsync(dto.challengeToken);
      } catch {
        throw new BadRequestException(
          'Mã OTP đã hết hạn hoặc phiên xác thực không hợp lệ. Vui lòng yêu cầu mã mới.',
        );
      }
      if (
        decoded?.purpose !== 'otp-reset' ||
        decoded?.email !== emailKey ||
        !(await bcrypt.compare(dto.otp.trim(), decoded.otpHash))
      ) {
        throw new BadRequestException('Mã OTP không chính xác.');
      }
    } else {
      const entry = this.otpStore.get(emailKey);
      if (!entry || entry.otp !== dto.otp.trim()) {
        throw new BadRequestException('Mã OTP không chính xác.');
      }
      if (entry.expiresAt < Date.now()) {
        this.otpStore.delete(emailKey);
        throw new BadRequestException(
          'Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới.',
        );
      }
    }

    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim() },
    });
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản.');
    }

    const passwordHash = await bcrypt.hash(dto.newPass, 10);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    this.otpStore.delete(emailKey);
    this.failedAttempts.delete(emailKey);

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Đặt lại mật khẩu qua OTP',
        `Tài khoản ${user.email} đã đặt lại mật khẩu thành công`,
        user.name,
        user.email,
        user.id,
      ),
    );

    return { message: 'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập ngay.' };
  }

  async me(currentUser: AuthenticatedUser) {
    if (currentUser.role === 'reader' && currentUser.readerId) {
      const reader = await this.prisma.reader.findUnique({
        where: { id: currentUser.readerId },
      });
      if (!reader) throw new NotFoundException('Không tìm thấy hồ sơ độc giả');
      return {
        id: 0,
        readerId: reader.id,
        readerCard: reader.card,
        readerType: ReaderTypeMapper.toLabel(reader.type),
        email: reader.email,
        name: reader.name,
        role: 'reader',
      };
    }

    const user = await this.prisma.user.findUnique({
      where: { id: currentUser.id },
      include: { reader: true },
    });
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản');
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: UserRoleMapper.toLabel(user.role),
      ...(user.reader
        ? {
            readerId: user.reader.id,
            readerCard: user.reader.card,
            studentCode: user.reader.studentCode,
            faculty: user.reader.faculty,
            readerType: ReaderTypeMapper.toLabel(user.reader.type),
          }
        : {}),
    };
  }

  async logout(user?: AuthenticatedUser) {
    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Đăng xuất',
        `Người dùng ${user?.email ?? 'hệ thống'} đăng xuất`,
        user?.name ?? 'System',
        user?.email,
        user?.id || undefined,
      ),
    );
    return { message: 'Đăng xuất thành công' };
  }

  async changePassword(dto: ChangePasswordDto, currentUser: AuthenticatedUser) {
    if (currentUser.role === 'reader') {
      throw new ForbiddenException(
        'Độc giả đăng nhập bằng Email và Số thẻ thư viện, không dùng mật khẩu nhân sự.',
      );
    }
    const user = await this.prisma.user.findUnique({
      where: { id: currentUser.id },
    });

    if (!user || !(await bcrypt.compare(dto.current, user.passwordHash))) {
      throw new BadRequestException('Mật khẩu hiện tại không đúng');
    }

    const newHash = await bcrypt.hash(dto.newPass, 10);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newHash },
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Đổi mật khẩu',
        `Tài khoản ${user.email} đã thay đổi mật khẩu`,
        user.name,
        user.email,
        user.id,
      ),
    );

    return { message: 'Đổi mật khẩu thành công' };
  }

  async updateProfile(dto: UpdateProfileDto, currentUser: AuthenticatedUser) {
    if (currentUser.role === 'reader') {
      throw new ForbiddenException(
        'Vui lòng liên hệ thủ thư để cập nhật thông tin thẻ độc giả.',
      );
    }
    const user = await this.prisma.user.findUnique({
      where: { id: currentUser.id },
      include: { reader: true },
    });
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');

    const nextRole =
      user.role === UserRole.ADMIN && dto.role
        ? UserRoleMapper.fromInput(dto.role)
        : user.role;

    const updated = await this.prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: user.id },
        data: {
          name: dto.name,
          role: nextRole,
        },
      });
      if (user.readerId) {
        await tx.reader.update({
          where: { id: user.readerId },
          data: { name: dto.name },
        });
      }
      return u;
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Cập nhật hồ sơ',
        `Cập nhật tên hiển thị thành: ${updated.name}`,
        updated.name,
        updated.email,
        updated.id,
      ),
    );

    return {
      id: updated.id,
      email: updated.email,
      name: updated.name,
      role: UserRoleMapper.toLabel(updated.role),
    };
  }
}
