import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { EventEmitter2 } from '@nestjs/event-emitter';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { UserRoleMapper } from '../../core/mappers/enum-label.mapper';
import { ChangePasswordDto, LoginDto, UpdateProfileDto } from './dto/auth.dto';
import { AuthenticatedUser } from './decorators/current-user.decorator';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

@Injectable()
export class AuthService {
  private readonly failedAttempts = new Map<
    string,
    { count: number; lockedUntil: number | null }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly eventEmitter: EventEmitter2,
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
      where: { email: dto.email },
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

    this.failedAttempts.delete(emailKey);

    const role = UserRoleMapper.toLabel(user.role);
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      name: user.name,
      role,
      roleEnum: user.role,
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Đăng nhập',
        `Tài khoản: ${user.email}`,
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
    };
  }

  async me(currentUser: AuthenticatedUser) {
    const user = await this.prisma.user.findUnique({
      where: { id: currentUser.id },
    });
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản');
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: UserRoleMapper.toLabel(user.role),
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
        user?.id,
      ),
    );
    return { message: 'Đăng xuất thành công' };
  }

  async changePassword(dto: ChangePasswordDto, currentUser: AuthenticatedUser) {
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
    const user = await this.prisma.user.findUnique({
      where: { id: currentUser.id },
    });
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');

    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        name: dto.name,
        role: dto.role ? UserRoleMapper.fromInput(dto.role) : user.role,
      },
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
