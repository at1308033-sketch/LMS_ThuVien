import { Injectable } from '@nestjs/common';
import {
  BookCopyCondition as PrismaCondition,
  BookCopyStatus as PrismaCopyStatus,
  Prisma,
} from '@prisma/client';
import { BookCopyEntity } from '../../../core/domain/entities/catalog.entity';
import {
  BookCopyStatus,
  PhysicalCondition,
} from '../../../core/domain/enums/library.enums';
import {
  IBookCopyRepository,
  TransactionContext,
} from '../../../core/domain/ports/repository.ports';
import { CopyBarcode } from '../../../core/domain/value-objects/library-identifiers.vo';
import { resolvePrismaClient } from '../../../core/infrastructure/prisma-unit-of-work';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class PrismaBookCopyRepository implements IBookCopyRepository {
  constructor(private readonly prisma: PrismaService) {}

  private mapToDomain(row: any): BookCopyEntity {
    return new BookCopyEntity({
      id: row.id,
      bookId: row.bookId ?? row.book_id,
      barcode: new CopyBarcode(row.copyCode ?? row.copy_code),
      shelfLocation: row.shelfLocation ?? row.shelf_location,
      condition: row.condition as PhysicalCondition,
      status: row.status as BookCopyStatus,
      acquiredAt: row.acquiredAt ?? row.acquired_at,
      acquisitionSource: row.acquisitionSource ?? row.acquisition_source,
      unitPrice:
        row.unitPrice !== null && row.unitPrice !== undefined
          ? Number(row.unitPrice)
          : row.unit_price !== null && row.unit_price !== undefined
            ? Number(row.unit_price)
            : null,
      notes: row.notes,
      deletedAt: row.deletedAt ?? row.deleted_at,
    });
  }

  async findById(
    copyId: string,
    tx?: TransactionContext,
  ): Promise<BookCopyEntity | null> {
    const client = resolvePrismaClient(this.prisma, tx);
    const row = await client.bookCopy.findUnique({ where: { id: copyId } });
    return row && !row.deletedAt ? this.mapToDomain(row) : null;
  }

  async findByCopyCode(
    copyCode: string,
    tx?: TransactionContext,
  ): Promise<BookCopyEntity | null> {
    const client = resolvePrismaClient(this.prisma, tx);
    const row = await client.bookCopy.findUnique({
      where: { copyCode: copyCode.trim().toUpperCase() },
    });
    return row && !row.deletedAt ? this.mapToDomain(row) : null;
  }

  async findByIdsForUpdate(
    copyIds: string[],
    tx: TransactionContext,
  ): Promise<BookCopyEntity[]> {
    if (!copyIds.length) return [];
    const client = resolvePrismaClient(this.prisma, tx);
    const rows = await client.$queryRaw<any[]>`
      SELECT id, book_id, copy_code, shelf_location, condition, status, acquired_at, acquisition_source, unit_price, notes, deleted_at
      FROM book_copies
      WHERE id IN (${Prisma.join(copyIds)})
        AND deleted_at IS NULL
      ORDER BY copy_code ASC
      FOR UPDATE
    `;
    return rows.map((r) => this.mapToDomain(r));
  }

  async findFirstAvailableForUpdate(
    bookId: string,
    excludedCopyIds: string[],
    tx: TransactionContext,
  ): Promise<BookCopyEntity | null> {
    const client = resolvePrismaClient(this.prisma, tx);
    const rows = excludedCopyIds.length
      ? await client.$queryRaw<any[]>`
          SELECT id, book_id, copy_code, shelf_location, condition, status, acquired_at, acquisition_source, unit_price, notes, deleted_at
          FROM book_copies
          WHERE book_id = ${bookId}::uuid
            AND status = 'AVAILABLE'::"BookCopyStatus"
            AND deleted_at IS NULL
            AND id NOT IN (${Prisma.join(excludedCopyIds)})
          ORDER BY copy_code ASC
          LIMIT 1
          FOR UPDATE SKIP LOCKED
        `
      : await client.$queryRaw<any[]>`
          SELECT id, book_id, copy_code, shelf_location, condition, status, acquired_at, acquisition_source, unit_price, notes, deleted_at
          FROM book_copies
          WHERE book_id = ${bookId}::uuid
            AND status = 'AVAILABLE'::"BookCopyStatus"
            AND deleted_at IS NULL
          ORDER BY copy_code ASC
          LIMIT 1
          FOR UPDATE SKIP LOCKED
        `;
    return rows[0] ? this.mapToDomain(rows[0]) : null;
  }

  async countAvailableByBookIds(
    bookIds: string[],
    tx?: TransactionContext,
  ): Promise<Map<string, number>> {
    const result = new Map<string, number>();
    if (!bookIds.length) return result;
    const client = resolvePrismaClient(this.prisma, tx);
    const groups = await client.bookCopy.groupBy({
      by: ['bookId'],
      where: {
        bookId: { in: bookIds },
        status: PrismaCopyStatus.AVAILABLE,
        deletedAt: null,
      },
      _count: { _all: true },
    });
    for (const g of groups) {
      result.set(g.bookId, g._count._all);
    }
    return result;
  }

  async save(copy: BookCopyEntity, tx?: TransactionContext): Promise<void> {
    const client = resolvePrismaClient(this.prisma, tx);
    const s = copy.snapshot();
    await client.bookCopy.update({
      where: { id: s.id },
      data: {
        shelfLocation: s.shelfLocation ?? null,
        condition: s.condition as PrismaCondition,
        status: s.status as PrismaCopyStatus,
        notes: s.notes ?? null,
        deletedAt: s.deletedAt ?? null,
      },
    });
  }
}
