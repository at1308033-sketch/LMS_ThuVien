import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  Reader,
  ReaderStatus,
  ReaderType,
  User,
  UserRole,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import { UserRoleMapper } from '../../core/mappers/enum-label.mapper';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';

type UserWithRelations = User & {
  reader?: Reader | null;
  _count?: { createdLoans: number };
};

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
    private readonly idFactory?: DomainIdFactory,
  ) {}

  private serialize(user: UserWithRelations) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: UserRoleMapper.toLabel(user.role),
      roleEnum: user.role,
      isActive: user.isActive,
      readerId: user.readerId ?? null,
      readerCard: user.reader?.card ?? null,
      studentCode: user.reader?.studentCode ?? null,
      faculty: user.reader?.faculty ?? null,
      phone: user.reader?.phone ?? null,
      createdLoansCount: user._count?.createdLoans ?? 0,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  async findAll(filters?: { role?: string; q?: string }) {
    const roleFilter =
      filters?.role && filters.role.toLowerCase() !== 'all'
        ? UserRoleMapper.fromInput(filters.role)
        : undefined;
    const keyword = filters?.q?.trim();

    const users = await this.prisma.user.findMany({
      where: {
        ...(roleFilter ? { role: roleFilter } : {}),
        ...(keyword
          ? {
              OR: [
                { name: { contains: keyword, mode: 'insensitive' } },
                { email: { contains: keyword, mode: 'insensitive' } },
                {
                  reader: {
                    OR: [
                      { card: { contains: keyword, mode: 'insensitive' } },
                      {
                        studentCode: {
                          contains: keyword,
                          mode: 'insensitive',
                        },
                      },
                      { faculty: { contains: keyword, mode: 'insensitive' } },
                    ],
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ role: 'asc' }, { id: 'asc' }],
      include: {
        reader: true,
        _count: { select: { createdLoans: true } },
      },
    });
    return users.map((u) => this.serialize(u));
  }

  async create(dto: CreateUserDto, actor?: AuthenticatedUser) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException(`Email ${email} đã được sử dụng`);
    }

    const roleEnum = UserRoleMapper.fromInput(dto.role);
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const idGen = this.idFactory ?? new DomainIdFactory();

    const created = await this.prisma.$transaction(async (tx) => {
      let readerId: string | null = null;

      if (roleEnum === UserRole.STUDENT) {
        const existingReader = await tx.reader.findFirst({
          where: { email: { equals: email, mode: 'insensitive' } },
        });
        if (existingReader) {
          const updatedReader = await tx.reader.update({
            where: { id: existingReader.id },
            data: {
              name: dto.name.trim(),
              type: ReaderType.STUDENT,
              ...(dto.phone?.trim() ? { phone: dto.phone.trim() } : {}),
              ...(dto.studentCode?.trim()
                ? { studentCode: dto.studentCode.trim() }
                : {}),
              ...(dto.faculty?.trim() ? { faculty: dto.faculty.trim() } : {}),
            },
          });
          readerId = updatedReader.id;
        } else {
          const newReader = await tx.reader.create({
            data: {
              id: idGen.createId('RD'),
              name: dto.name.trim(),
              card: idGen.createLibraryCardNumber(),
              studentCode: dto.studentCode?.trim() || null,
              faculty: dto.faculty?.trim() || null,
              phone: dto.phone?.trim() || '0900000000',
              email,
              type: ReaderType.STUDENT,
              status: ReaderStatus.ACTIVE,
            },
          });
          readerId = newReader.id;
        }
      }

      return tx.user.create({
        data: {
          name: dto.name.trim(),
          email,
          passwordHash,
          role: roleEnum,
          isActive: true,
          readerId,
        },
        include: {
          reader: true,
          _count: { select: { createdLoans: true } },
        },
      });
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Tạo tài khoản người dùng',
        `${created.name} (${created.email}) - Vai trò: ${UserRoleMapper.toLabel(created.role)}`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return this.serialize(created);
  }

  async update(id: number, dto: UpdateUserDto, actor?: AuthenticatedUser) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      include: { reader: true },
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy tài khoản #${id}`);
    }

    const nextRole = dto.role
      ? UserRoleMapper.fromInput(dto.role)
      : existing.role;
    const nextIsActive =
      dto.isActive !== undefined ? dto.isActive : existing.isActive;

    if (
      existing.role === UserRole.ADMIN &&
      (nextRole !== UserRole.ADMIN || nextIsActive === false)
    ) {
      const adminCount = await this.prisma.user.count({
        where: { role: UserRole.ADMIN, isActive: true },
      });
      if (adminCount <= 1) {
        throw new BadRequestException(
          'Hệ thống phải giữ lại ít nhất 1 tài khoản Quản trị viên (Admin) đang hoạt động.',
        );
      }
    }

    const nextPasswordHash = dto.password
      ? await bcrypt.hash(dto.password, 10)
      : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      if (existing.readerId) {
        await tx.reader.update({
          where: { id: existing.readerId },
          data: {
            ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
            ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
            ...(dto.studentCode !== undefined
              ? { studentCode: dto.studentCode.trim() || null }
              : {}),
            ...(dto.faculty !== undefined
              ? { faculty: dto.faculty.trim() || null }
              : {}),
            ...(dto.isActive !== undefined
              ? {
                  status: dto.isActive
                    ? ReaderStatus.ACTIVE
                    : ReaderStatus.LOCKED,
                }
              : {}),
          },
        });
      }

      return tx.user.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name.trim() }),
          ...(dto.role !== undefined && { role: nextRole }),
          ...(dto.isActive !== undefined && { isActive: dto.isActive }),
          ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
        },
        include: {
          reader: true,
          _count: { select: { createdLoans: true } },
        },
      });
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Cập nhật tài khoản người dùng',
        `${updated.email} -> ${updated.name} (${UserRoleMapper.toLabel(updated.role)}, ${updated.isActive ? 'Hoạt động' : 'Đã khóa'})`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return this.serialize(updated);
  }

  async toggleStatus(id: number, actor?: AuthenticatedUser) {
    if (actor?.id === id) {
      throw new BadRequestException(
        'Không thể tự khóa tài khoản đang đăng nhập.',
      );
    }
    const existing = await this.prisma.user.findUnique({
      where: { id },
      include: { reader: true },
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy tài khoản #${id}`);
    }

    const nextIsActive = !existing.isActive;
    if (existing.role === UserRole.ADMIN && !nextIsActive) {
      const activeAdmins = await this.prisma.user.count({
        where: { role: UserRole.ADMIN, isActive: true },
      });
      if (activeAdmins <= 1) {
        throw new BadRequestException(
          'Không thể khóa tài khoản Admin hoạt động cuối cùng.',
        );
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (existing.readerId) {
        await tx.reader.update({
          where: { id: existing.readerId },
          data: {
            status: nextIsActive ? ReaderStatus.ACTIVE : ReaderStatus.LOCKED,
          },
        });
      }
      return tx.user.update({
        where: { id },
        data: { isActive: nextIsActive },
        include: {
          reader: true,
          _count: { select: { createdLoans: true } },
        },
      });
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        nextIsActive ? 'Mở khóa tài khoản' : 'Khóa tài khoản',
        `${updated.name} (${updated.email})`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return this.serialize(updated);
  }

  async remove(id: number, actor?: AuthenticatedUser) {
    if (actor?.id === id) {
      throw new BadRequestException(
        'Không thể tự xóa tài khoản đang đăng nhập.',
      );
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
        throw new BadRequestException(
          'Không thể xóa tài khoản Admin cuối cùng.',
        );
      }
    }

    await this.prisma.user.delete({ where: { id } });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Xóa tài khoản người dùng',
        `${existing.name} (${existing.email})`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return { message: 'Đã xóa tài khoản thành công' };
  }
}
