import { Injectable } from '@nestjs/common';
import {
  BookCopyCondition as PrismaCondition,
  BorrowItemStatus as PrismaItemStatus,
  BorrowRequestStatus as PrismaReqStatus,
  BorrowTransactionStatus as PrismaTxStatus,
  RenewalRequestStatus as PrismaRenewalStatus,
} from '@prisma/client';
import {
  BorrowRequestEntity,
  BorrowTransactionEntity,
} from '../../../core/domain/entities/borrowing.entity';
import {
  BorrowItemStatus,
  BorrowRequestStatus,
  BorrowTransactionStatus,
  PhysicalCondition,
  RenewalRequestStatus,
} from '../../../core/domain/enums/library.enums';
import {
  IBorrowRequestRepository,
  IBorrowTransactionRepository,
  TransactionContext,
} from '../../../core/domain/ports/repository.ports';
import { resolvePrismaClient } from '../../../core/infrastructure/prisma-unit-of-work';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class PrismaBorrowRequestRepository implements IBorrowRequestRepository {
  constructor(private readonly prisma: PrismaService) {}

  private mapToDomain(row: any): BorrowRequestEntity {
    return new BorrowRequestEntity({
      id: row.id,
      requestCode: row.requestCode,
      requesterUserId: row.requesterUserId,
      reviewedByUserId: row.reviewedByUserId,
      status: row.status as BorrowRequestStatus,
      requestedAt: row.requestedAt,
      reviewedAt: row.reviewedAt,
      holdExpiresAt: row.holdExpiresAt,
      cancelledAt: row.cancelledAt,
      rejectionReason: row.rejectionReason,
      notes: row.notes,
      items: (row.items ?? []).map((i: any) => ({
        id: i.id,
        bookId: i.bookId,
        quantity: i.quantity,
        assignedCopyId: i.assignedCopyId,
      })),
    });
  }

  async findById(
    requestId: string,
    tx?: TransactionContext,
  ): Promise<BorrowRequestEntity | null> {
    const client = resolvePrismaClient(this.prisma, tx);
    const row = await client.borrowRequest.findUnique({
      where: { id: requestId },
      include: { items: true },
    });
    return row ? this.mapToDomain(row) : null;
  }

  async countOpenRequestsByUserId(
    userId: string,
    tx?: TransactionContext,
  ): Promise<number> {
    const client = resolvePrismaClient(this.prisma, tx);
    const open = await client.borrowRequest.findMany({
      where: {
        requesterUserId: userId,
        status: { in: [PrismaReqStatus.PENDING, PrismaReqStatus.APPROVED] },
        transaction: null,
      },
      include: { items: true },
    });
    return open.reduce(
      (sum, req) => sum + req.items.reduce((s, item) => s + item.quantity, 0),
      0,
    );
  }

  async hasApprovedWaitingRequestForBooks(
    bookIds: string[],
    tx?: TransactionContext,
  ): Promise<boolean> {
    if (!bookIds.length) return false;
    const client = resolvePrismaClient(this.prisma, tx);
    const count = await client.borrowRequestItem.count({
      where: {
        bookId: { in: bookIds },
        borrowRequest: {
          status: PrismaReqStatus.APPROVED,
          transaction: null,
        },
      },
    });
    return count > 0;
  }

  async save(
    request: BorrowRequestEntity,
    tx?: TransactionContext,
  ): Promise<void> {
    const client = resolvePrismaClient(this.prisma, tx);
    const s = request.snapshot();

    const exists = await client.borrowRequest.findUnique({ where: { id: s.id } });
    if (!exists) {
      await client.borrowRequest.create({
        data: {
          id: s.id,
          requestCode: s.requestCode,
          requesterUserId: s.requesterUserId,
          reviewedByUserId: s.reviewedByUserId ?? null,
          status: s.status as PrismaReqStatus,
          requestedAt: s.requestedAt,
          reviewedAt: s.reviewedAt ?? null,
          holdExpiresAt: s.holdExpiresAt ?? null,
          cancelledAt: s.cancelledAt ?? null,
          rejectionReason: s.rejectionReason ?? null,
          notes: s.notes ?? null,
          items: {
            create: s.items.map((item) => ({
              id: item.id,
              bookId: item.bookId,
              quantity: item.quantity,
              assignedCopyId: item.assignedCopyId ?? null,
            })),
          },
        },
      });
      return;
    }

    await client.borrowRequest.update({
      where: { id: s.id },
      data: {
        reviewedByUserId: s.reviewedByUserId ?? null,
        status: s.status as PrismaReqStatus,
        reviewedAt: s.reviewedAt ?? null,
        holdExpiresAt: s.holdExpiresAt ?? null,
        cancelledAt: s.cancelledAt ?? null,
        rejectionReason: s.rejectionReason ?? null,
        notes: s.notes ?? null,
      },
    });

    for (const item of s.items) {
      await client.borrowRequestItem.update({
        where: { id: item.id },
        data: { assignedCopyId: item.assignedCopyId ?? null },
      });
    }
  }
}

@Injectable()
export class PrismaBorrowTransactionRepository
  implements IBorrowTransactionRepository
{
  constructor(private readonly prisma: PrismaService) {}

  private mapToDomain(row: any): BorrowTransactionEntity {
    return new BorrowTransactionEntity({
      id: row.id,
      transactionCode: row.transactionCode,
      borrowerUserId: row.borrowerUserId,
      librarianUserId: row.librarianUserId,
      borrowRequestId: row.borrowRequestId,
      policyId: row.policyId,
      borrowDate: row.borrowDate,
      dueDate: row.dueDate,
      returnDate: row.returnDate,
      renewCount: row.renewCount,
      renewalRequestStatus: row.renewalRequestStatus as RenewalRequestStatus,
      renewalRequestedAt: row.renewalRequestedAt,
      renewalReviewNote: row.renewalReviewNote,
      status: row.status as BorrowTransactionStatus,
      notes: row.notes,
      items: (row.items ?? []).map((i: any) => ({
        id: i.id,
        bookCopyId: i.bookCopyId,
        status: i.status as BorrowItemStatus,
        returnedAt: i.returnedAt,
        returnedToUserId: i.returnedToUserId,
        returnCondition: (i.returnCondition as PhysicalCondition) ?? null,
        violationNote: i.violationNote,
        compensationAmount:
          i.compensationAmount !== null && i.compensationAmount !== undefined
            ? Number(i.compensationAmount)
            : null,
      })),
    });
  }

  async findById(
    transactionId: string,
    tx?: TransactionContext,
  ): Promise<BorrowTransactionEntity | null> {
    const client = resolvePrismaClient(this.prisma, tx);
    const row = await client.borrowTransaction.findUnique({
      where: { id: transactionId },
      include: { items: true },
    });
    return row ? this.mapToDomain(row) : null;
  }

  async countActiveBorrowedCopiesByUserId(
    userId: string,
    tx?: TransactionContext,
  ): Promise<number> {
    const client = resolvePrismaClient(this.prisma, tx);
    return client.borrowItem.count({
      where: {
        status: { in: [PrismaItemStatus.BORROWED, PrismaItemStatus.OVERDUE] },
        transaction: { borrowerUserId: userId },
      },
    });
  }

  async countOverdueByUserId(
    userId: string,
    tx?: TransactionContext,
  ): Promise<number> {
    const client = resolvePrismaClient(this.prisma, tx);
    return client.borrowTransaction.count({
      where: {
        borrowerUserId: userId,
        status: PrismaTxStatus.OVERDUE,
      },
    });
  }

  async save(
    transaction: BorrowTransactionEntity,
    tx?: TransactionContext,
  ): Promise<void> {
    const client = resolvePrismaClient(this.prisma, tx);
    const s = transaction.snapshot();

    const exists = await client.borrowTransaction.findUnique({
      where: { id: s.id },
    });
    if (!exists) {
      await client.borrowTransaction.create({
        data: {
          id: s.id,
          transactionCode: s.transactionCode,
          borrowerUserId: s.borrowerUserId,
          librarianUserId: s.librarianUserId,
          borrowRequestId: s.borrowRequestId ?? null,
          policyId: s.policyId,
          borrowDate: s.borrowDate,
          dueDate: s.dueDate,
          returnDate: s.returnDate ?? null,
          renewCount: s.renewCount,
          renewalRequestStatus: s.renewalRequestStatus as PrismaRenewalStatus,
          renewalRequestedAt: s.renewalRequestedAt ?? null,
          renewalReviewNote: s.renewalReviewNote ?? null,
          status: s.status as PrismaTxStatus,
          notes: s.notes ?? null,
          items: {
            create: s.items.map((item) => ({
              id: item.id,
              bookCopyId: item.bookCopyId,
              status: item.status as PrismaItemStatus,
              returnedAt: item.returnedAt ?? null,
              returnedToUserId: item.returnedToUserId ?? null,
              returnCondition: (item.returnCondition as PrismaCondition) ?? null,
              violationNote: item.violationNote ?? null,
              compensationAmount: item.compensationAmount ?? null,
            })),
          },
        },
      });
      return;
    }

    await client.borrowTransaction.update({
      where: { id: s.id },
      data: {
        dueDate: s.dueDate,
        returnDate: s.returnDate ?? null,
        renewCount: s.renewCount,
        renewalRequestStatus: s.renewalRequestStatus as PrismaRenewalStatus,
        renewalRequestedAt: s.renewalRequestedAt ?? null,
        renewalReviewNote: s.renewalReviewNote ?? null,
        status: s.status as PrismaTxStatus,
      },
    });

    for (const item of s.items) {
      await client.borrowItem.update({
        where: { id: item.id },
        data: {
          status: item.status as PrismaItemStatus,
          returnedAt: item.returnedAt ?? null,
          returnedToUserId: item.returnedToUserId ?? null,
          returnCondition: (item.returnCondition as PrismaCondition) ?? null,
          violationNote: item.violationNote ?? null,
          compensationAmount: item.compensationAmount ?? null,
        },
      });
    }
  }
}
