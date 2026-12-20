import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PolicyTargetGroup } from '@prisma/client';
import { BorrowerPolicyGroup } from '../../core/domain/enums/library.enums';
import {
  IPolicyRepository,
  POLICY_REPOSITORY,
} from '../../core/domain/ports/repository.ports';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { POLICY_GROUP_LABELS } from '../../core/mappers/enum-label.mapper';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { UpdateLibraryPolicyDto } from './dto/policy.dto';

@Injectable()
export class PolicyService {
  constructor(
    @Inject(POLICY_REPOSITORY) private readonly policyRepo: IPolicyRepository,
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async findAll() {
    const rows = await this.prisma.libraryPolicy.findMany({
      orderBy: { targetGroup: 'asc' },
    });
    return rows.map((p) => ({
      ...p,
      damageCompensationRate: Number(p.damageCompensationRate),
      targetGroupLabel: POLICY_GROUP_LABELS[p.targetGroup] ?? p.targetGroup,
    }));
  }

  async updateByGroup(
    targetGroup: PolicyTargetGroup,
    dto: UpdateLibraryPolicyDto,
    actor: AuthenticatedUser,
  ) {
    const existing = await this.policyRepo.findByTargetGroup(
      targetGroup as unknown as BorrowerPolicyGroup,
    );
    if (!existing) {
      throw new NotFoundException(`Chưa khởi tạo chính sách cho ${targetGroup}.`);
    }

    const updated = await this.prisma.libraryPolicy.update({
      where: { targetGroup },
      data: {
        ...dto,
        updatedBy: actor.id,
      },
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'POLICY_UPDATE',
        'LibraryPolicy',
        updated.id,
        actor.id,
        actor.email,
        { maxConcurrentBooks: existing.maxConcurrentBooks, defaultLoanDays: existing.defaultLoanDays },
        dto as Record<string, unknown>,
      ),
    );

    return {
      ...updated,
      damageCompensationRate: Number(updated.damageCompensationRate),
      targetGroupLabel: POLICY_GROUP_LABELS[updated.targetGroup] ?? updated.targetGroup,
    };
  }
}
