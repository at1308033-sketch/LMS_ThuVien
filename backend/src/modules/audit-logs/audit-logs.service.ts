import { Injectable } from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';

export class CreateAuditLogDto {
  @IsString()
  action: string;

  @IsOptional()
  @IsString()
  details?: string;
}

@Injectable()
export class AuditLogsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idFactory: DomainIdFactory,
  ) {}

  private serialize(log: any) {
    return {
      id: log.id,
      action: log.action,
      details: log.details,
      user: log.actorName,
      email: log.actorEmail,
      date: log.createdAt.toISOString(),
    };
  }

  async findAll() {
    const logs = await this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return logs.map((l) => this.serialize(l));
  }

  async create(dto: CreateAuditLogDto, actor?: AuthenticatedUser) {
    const log = await this.prisma.auditLog.create({
      data: {
        id: this.idFactory.createId('AL'),
        action: dto.action,
        details: dto.details ?? '',
        actorName: actor?.name ?? 'System',
        actorEmail: actor?.email,
        userId: actor?.id,
      },
    });
    return this.serialize(log);
  }
}
