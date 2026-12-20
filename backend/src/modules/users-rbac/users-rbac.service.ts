import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { UserStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import {
  CreateUserDto,
  UpdateRolePermissionsDto,
  UpdateUserDto,
} from './dto/user.dto';

@Injectable()
export class UsersRbacService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private serializeUser(row: any) {
    return {
      id: row.id,
      username: row.username,
      email: row.email,
      fullName: row.fullName,
      avatarUrl: row.avatarUrl,
      status: row.status,
      lastLoginAt: row.lastLoginAt,
      createdAt: row.createdAt,
      roles: (row.userRoles ?? []).map((ur: any) => ur.role.code),
      roleNames: (row.userRoles ?? []).map((ur: any) => ur.role.name),
      studentCode: row.studentProfile?.studentCode ?? null,
      teacherCode: row.teacherProfile?.teacherCode ?? null,
    };
  }

  async findAll(query?: string, roleCode?: string, status?: UserStatus) {
    const clean = query?.trim();
    const rows = await this.prisma.user.findMany({
      where: {
        deletedAt: null,
        ...(status ? { status } : {}),
        ...(clean
          ? {
              OR: [
                { fullName: { contains: clean, mode: 'insensitive' } },
                { email: { contains: clean, mode: 'insensitive' } },
                { username: { contains: clean, mode: 'insensitive' } },
              ],
            }
          : {}),
        ...(roleCode
          ? { userRoles: { some: { role: { code: roleCode } } } }
          : {}),
      },
      include: {
        userRoles: { include: { role: true } },
        studentProfile: { select: { studentCode: true } },
        teacherProfile: { select: { teacherCode: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((r) => this.serializeUser(r));
  }

  async create(dto: CreateUserDto, actor: AuthenticatedUser) {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim().toLowerCase();

    const dup = await this.prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
    });
    if (dup) {
      throw new ConflictException('Email hoặc tên đăng nhập đã tồn tại.');
    }

    const roles = await this.prisma.role.findMany({
      where: { code: { in: dto.roleCodes } },
    });
    if (roles.length !== dto.roleCodes.length) {
      throw new BadRequestException('Danh sách vai trò chứa mã không hợp lệ.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          username,
          email,
          fullName: dto.fullName.trim(),
          passwordHash,
          status: UserStatus.ACTIVE,
        },
      });
      await tx.userRole.createMany({
        data: roles.map((r) => ({
          userId: user.id,
          roleId: r.id,
          assignedBy: actor.id,
        })),
      });
      return tx.user.findUniqueOrThrow({
        where: { id: user.id },
        include: { userRoles: { include: { role: true } } },
      });
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'USER_CREATE',
        'User',
        created.id,
        actor.id,
        actor.email,
        null,
        { username, email, roles: dto.roleCodes },
      ),
    );

    return this.serializeUser(created);
  }

  async update(id: string, dto: UpdateUserDto, actor: AuthenticatedUser) {
    const existing = await this.prisma.user.findUnique({
      where: { id },
      include: { userRoles: { include: { role: true } } },
    });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('Không tìm thấy tài khoản.');
    }

    const wasAdmin = existing.userRoles.some((ur) => ur.role.code === 'ADMIN');
    const removingAdmin =
      dto.roleCodes && !dto.roleCodes.includes('ADMIN') && wasAdmin;
    const lockingAdmin =
      dto.status && dto.status !== UserStatus.ACTIVE && wasAdmin;

    if (removingAdmin || lockingAdmin) {
      const activeAdminCount = await this.prisma.user.count({
        where: {
          deletedAt: null,
          status: UserStatus.ACTIVE,
          userRoles: { some: { role: { code: 'ADMIN' } } },
        },
      });
      if (activeAdminCount <= 1) {
        throw new BadRequestException(
          'Không thể khóa hoặc hạ quyền quản trị viên hoạt động cuối cùng.',
        );
      }
    }

    const passwordHash = dto.resetPassword
      ? await bcrypt.hash(dto.resetPassword, 10)
      : undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: {
          ...(dto.fullName ? { fullName: dto.fullName.trim() } : {}),
          ...(dto.status ? { status: dto.status } : {}),
          ...(dto.status === UserStatus.ACTIVE
            ? { failedLoginAttempts: 0, lockedUntil: null }
            : {}),
          ...(passwordHash ? { passwordHash } : {}),
        },
      });

      if (dto.roleCodes) {
        const roles = await tx.role.findMany({
          where: { code: { in: dto.roleCodes } },
        });
        if (roles.length !== dto.roleCodes.length) {
          throw new BadRequestException('Vai trò được chọn không tồn tại.');
        }
        await tx.userRole.deleteMany({ where: { userId: id } });
        await tx.userRole.createMany({
          data: roles.map((r) => ({
            userId: id,
            roleId: r.id,
            assignedBy: actor.id,
          })),
        });
      }

      return tx.user.findUniqueOrThrow({
        where: { id },
        include: { userRoles: { include: { role: true } } },
      });
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'USER_UPDATE',
        'User',
        id,
        actor.id,
        actor.email,
        { status: existing.status, roles: existing.userRoles.map((u) => u.role.code) },
        { status: updated.status, roles: updated.userRoles.map((u) => u.role.code) },
      ),
    );

    return this.serializeUser(updated);
  }

  async listRolesAndPermissions() {
    const [roles, permissions] = await Promise.all([
      this.prisma.role.findMany({
        include: {
          rolePermissions: { include: { permission: true } },
          _count: { select: { userRoles: true } },
        },
        orderBy: { code: 'asc' },
      }),
      this.prisma.permission.findMany({ orderBy: { code: 'asc' } }),
    ]);

    return {
      roles: roles.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
        userCount: r._count.userRoles,
        permissions: r.rolePermissions.map((rp) => rp.permission.code),
      })),
      permissions,
    };
  }

  async updateRolePermissions(
    roleCode: string,
    dto: UpdateRolePermissionsDto,
    actor: AuthenticatedUser,
  ) {
    const role = await this.prisma.role.findUnique({ where: { code: roleCode } });
    if (!role) throw new NotFoundException(`Không tìm thấy vai trò ${roleCode}.`);

    const perms = await this.prisma.permission.findMany({
      where: { code: { in: dto.permissionCodes } },
    });
    if (perms.length !== dto.permissionCodes.length) {
      throw new BadRequestException('Chứa mã quyền không tồn tại.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
      if (perms.length) {
        await tx.rolePermission.createMany({
          data: perms.map((p) => ({ roleId: role.id, permissionId: p.id })),
        });
      }
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'ROLE_PERMISSIONS_UPDATE',
        'Role',
        role.id,
        actor.id,
        actor.email,
        null,
        { roleCode, permissionCodes: dto.permissionCodes },
      ),
    );

    return this.listRolesAndPermissions();
  }
}
