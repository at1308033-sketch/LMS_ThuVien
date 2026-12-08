import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { User, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import { UserRoleMapper } from '../../core/mappers/enum-label.mapper';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private serialize(user: User & { _count?: { createdLoans: number } }) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: UserRoleMapper.toLabel(user.role),
      roleEnum: user.role,
      createdLoansCount: user._count?.createdLoans ?? 0,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  async findAll() {
    const users = await this.prisma.user.findMany({
      orderBy: { id: 'asc' },
      include: { _count: { select: { createdLoans: true } } },
    });
    return users.map((u) => this.serialize(u));
  }

  async create(dto: CreateUserDto, actor?: AuthenticatedUser) {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing) {
      throw new ConflictException(`Email ${dto.email} đã được sử dụng`);
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: dto.email,
        passwordHash,
        role: UserRoleMapper.fromInput(dto.role),
      },
      include: { _count: { select: { createdLoans: true } } },
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Tạo tài khoản nhân sự',
        `${created.name} (${created.email}) - Vai trò: ${UserRoleMapper.toLabel(created.role)}`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return this.serialize(created);
  }

  async update(id: number, dto: UpdateUserDto, actor?: AuthenticatedUser) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy tài khoản #${id}`);
    }

    const nextRole = dto.role ? UserRoleMapper.fromInput(dto.role) : existing.role;
    if (existing.role === UserRole.ADMIN && nextRole !== UserRole.ADMIN) {
      const adminCount = await this.prisma.user.count({
        where: { role: UserRole.ADMIN },
      });
      if (adminCount <= 1) {
        throw new BadRequestException(
          'Hệ thống phải giữ lại ít nhất 1 tài khoản Quản trị viên (Admin).',
        );
      }
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.role !== undefined && { role: nextRole }),
        ...(dto.password ? { passwordHash: await bcrypt.hash(dto.password, 10) } : {}),
      },
      include: { _count: { select: { createdLoans: true } } },
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Cập nhật tài khoản nhân sự',
        `${updated.email} -> ${updated.name} (${UserRoleMapper.toLabel(updated.role)})`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return this.serialize(updated);
  }

  async remove(id: number, actor?: AuthenticatedUser) {
    if (actor?.id === id) {
      throw new BadRequestException('Không thể tự xóa tài khoản đang đăng nhập.');
    }
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy tài khoản #${id}`);
    }
    if (existing.role === UserRole.ADMIN) {
      const adminCount = await this.prisma.user.count({
        where: { role: UserRole.ADMIN },
      });
      if (adminCount <= 1) {
        throw new BadRequestException('Không thể xóa tài khoản Admin cuối cùng.');
      }
    }

    await this.prisma.user.delete({ where: { id } });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Xóa tài khoản nhân sự',
        `${existing.name} (${existing.email})`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return { message: 'Đã xóa tài khoản thành công' };
  }
}
