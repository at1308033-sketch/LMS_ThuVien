import { Injectable } from '@nestjs/common';
import { UserStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { RoleEntity, UserEntity } from '../../../core/domain/entities/user.entity';
import { AccountStatus } from '../../../core/domain/enums/library.enums';
import {
  IUserRepository,
  TransactionContext,
} from '../../../core/domain/ports/repository.ports';
import { resolvePrismaClient } from '../../../core/infrastructure/prisma-unit-of-work';

@Injectable()
export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaService) {}

  private mapToDomain(row: any): UserEntity {
    const roles: RoleEntity[] = (row.userRoles ?? []).map(
      (ur: any) =>
        new RoleEntity({
          id: ur.role.id,
          code: ur.role.code,
          name: ur.role.name,
          permissions: (ur.role.rolePermissions ?? []).map(
            (rp: any) => rp.permission.code,
          ),
        }),
    );

    return new UserEntity({
      id: row.id,
      username: row.username,
      email: row.email,
      fullName: row.fullName,
      passwordHash: row.passwordHash,
      avatarUrl: row.avatarUrl,
      status: row.status as AccountStatus,
      failedLoginAttempts: row.failedLoginAttempts,
      lockedUntil: row.lockedUntil,
      lastLoginAt: row.lastLoginAt,
      deletedAt: row.deletedAt,
      roles,
    });
  }

  private readonly includeRbac = {
    userRoles: {
      include: {
        role: {
          include: {
            rolePermissions: {
              include: { permission: true },
            },
          },
        },
      },
    },
  };

  async findByIdWithRbac(userId: string): Promise<UserEntity | null> {
    const row = await this.prisma.user.findUnique({
      where: { id: userId },
      include: this.includeRbac,
    });
    return row ? this.mapToDomain(row) : null;
  }

  async findByEmailOrUsername(identifier: string): Promise<UserEntity | null> {
    const clean = identifier.trim().toLowerCase();
    const row = await this.prisma.user.findFirst({
      where: {
        deletedAt: null,
        OR: [{ email: clean }, { username: clean }],
      },
      include: this.includeRbac,
    });
    return row ? this.mapToDomain(row) : null;
  }

  async saveAuthState(user: UserEntity, tx?: TransactionContext): Promise<void> {
    const client = resolvePrismaClient(this.prisma, tx);
    await client.user.update({
      where: { id: user.id },
      data: {
        status: user.status as UserStatus,
        failedLoginAttempts: user.failedLoginAttempts,
        lockedUntil: user.lockedUntil ?? null,
        lastLoginAt: user.lastLoginAt ?? null,
      },
    });
  }
}
