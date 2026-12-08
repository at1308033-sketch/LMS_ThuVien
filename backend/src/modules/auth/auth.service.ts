import {
  BadRequestException,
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

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    }

    const role = UserRoleMapper.toLabel(user.role);
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role,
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
