import { Injectable } from '@nestjs/common';
import { PolicyTargetGroup } from '@prisma/client';
import { LibraryPolicyEntity } from '../../../core/domain/entities/library-policy.entity';
import { BorrowerPolicyGroup } from '../../../core/domain/enums/library.enums';
import {
  IPolicyRepository,
  TransactionContext,
} from '../../../core/domain/ports/repository.ports';
import { resolvePrismaClient } from '../../../core/infrastructure/prisma-unit-of-work';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class PrismaPolicyRepository implements IPolicyRepository {
  constructor(private readonly prisma: PrismaService) {}

  private mapToDomain(row: any): LibraryPolicyEntity {
    return new LibraryPolicyEntity({
      id: row.id,
      targetGroup: row.targetGroup as BorrowerPolicyGroup,
      maxConcurrentBooks: row.maxConcurrentBooks,
      defaultLoanDays: row.defaultLoanDays,
      maxRenewals: row.maxRenewals,
      renewalDays: row.renewalDays,
      reservationHoldDays: row.reservationHoldDays,
      allowOverdueRenewal: row.allowOverdueRenewal,
      damageCompensationRate: Number(row.damageCompensationRate),
      isActive: row.isActive,
    });
  }

  async findByTargetGroup(
    group: BorrowerPolicyGroup,
    tx?: TransactionContext,
  ): Promise<LibraryPolicyEntity | null> {
    const client = resolvePrismaClient(this.prisma, tx);
    const row = await client.libraryPolicy.findUnique({
      where: { targetGroup: group as PolicyTargetGroup },
    });
    return row ? this.mapToDomain(row) : null;
  }

  async save(policy: LibraryPolicyEntity, tx?: TransactionContext): Promise<void> {
    const client = resolvePrismaClient(this.prisma, tx);
    await client.libraryPolicy.update({
      where: { id: policy.id },
      data: {
        maxConcurrentBooks: policy.maxConcurrentBooks,
        defaultLoanDays: policy.defaultLoanDays,
        maxRenewals: policy.maxRenewals,
        renewalDays: policy.renewalDays,
        reservationHoldDays: policy.reservationHoldDays,
        allowOverdueRenewal: policy.allowOverdueRenewal,
        damageCompensationRate: policy.damageCompensationRate,
        isActive: policy.isActive,
      },
    });
  }
}
