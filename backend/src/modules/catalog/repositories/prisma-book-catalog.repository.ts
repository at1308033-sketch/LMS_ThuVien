import { Injectable } from '@nestjs/common';
import { BookCopyStatus, Prisma } from '@prisma/client';
import { BookEntity } from '../../../core/domain/entities/catalog.entity';
import {
  CatalogFilterCriteria,
  IBookCatalogRepository,
  TransactionContext,
} from '../../../core/domain/ports/repository.ports';
import { resolvePrismaClient } from '../../../core/infrastructure/prisma-unit-of-work';
import { PrismaService } from '../../../prisma/prisma.service';

@Injectable()
export class PrismaBookCatalogRepository implements IBookCatalogRepository {
  constructor(private readonly prisma: PrismaService) {}

  private mapToDomain(row: any): BookEntity {
    return new BookEntity({
      id: row.id,
      isbn: row.isbn,
      title: row.title,
      subtitle: row.subtitle,
      categoryId: row.categoryId,
      publisherId: row.publisherId,
      publishYear: row.publishYear,
      language: row.language,
      pageCount: row.pageCount,
      recommendedGradeMin: row.recommendedGradeMin,
      recommendedGradeMax: row.recommendedGradeMax,
      coverUrl: row.coverUrl,
      description: row.description,
      deletedAt: row.deletedAt,
    });
  }

  async findById(bookId: string, tx?: TransactionContext): Promise<BookEntity | null> {
    const client = resolvePrismaClient(this.prisma, tx);
    const row = await client.book.findUnique({ where: { id: bookId } });
    return row && !row.deletedAt ? this.mapToDomain(row) : null;
  }

  async search(
    criteria: CatalogFilterCriteria,
  ): Promise<{ items: BookEntity[]; total: number }> {
    const page = Math.max(1, criteria.page ?? 1);
    const limit = Math.min(100, Math.max(1, criteria.limit ?? 20));
    const where: Prisma.BookWhereInput = { deletedAt: null };

    if (criteria.categoryId) where.categoryId = criteria.categoryId;
    if (criteria.authorId) {
      where.bookAuthors = { some: { authorId: criteria.authorId } };
    }
    if (criteria.gradeLevel) {
      where.AND = [
        {
          OR: [
            { recommendedGradeMin: null },
            { recommendedGradeMin: { lte: criteria.gradeLevel } },
          ],
        },
        {
          OR: [
            { recommendedGradeMax: null },
            { recommendedGradeMax: { gte: criteria.gradeLevel } },
          ],
        },
      ];
    }
    if (criteria.availableOnly) {
      where.copies = {
        some: { deletedAt: null, status: BookCopyStatus.AVAILABLE },
      };
    }
    if (criteria.keyword?.trim()) {
      const q = criteria.keyword.trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { isbn: { contains: q, mode: 'insensitive' } },
        {
          bookAuthors: {
            some: { author: { name: { contains: q, mode: 'insensitive' } } },
          },
        },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.book.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { title: 'asc' },
      }),
      this.prisma.book.count({ where }),
    ]);

    return { items: rows.map((r) => this.mapToDomain(r)), total };
  }

  async save(book: BookEntity, tx?: TransactionContext): Promise<void> {
    const client = resolvePrismaClient(this.prisma, tx);
    const s = book.snapshot();
    await client.book.upsert({
      where: { id: s.id },
      update: {
        isbn: s.isbn ?? null,
        title: s.title,
        subtitle: s.subtitle ?? null,
        categoryId: s.categoryId,
        publisherId: s.publisherId ?? null,
        publishYear: s.publishYear ?? null,
        language: s.language,
        pageCount: s.pageCount ?? null,
        recommendedGradeMin: s.recommendedGradeMin ?? null,
        recommendedGradeMax: s.recommendedGradeMax ?? null,
        coverUrl: s.coverUrl ?? null,
        description: s.description ?? null,
        deletedAt: s.deletedAt ?? null,
      },
      create: {
        id: s.id,
        isbn: s.isbn ?? null,
        title: s.title,
        subtitle: s.subtitle ?? null,
        categoryId: s.categoryId,
        publisherId: s.publisherId ?? null,
        publishYear: s.publishYear ?? null,
        language: s.language,
        pageCount: s.pageCount ?? null,
        recommendedGradeMin: s.recommendedGradeMin ?? null,
        recommendedGradeMax: s.recommendedGradeMax ?? null,
        coverUrl: s.coverUrl ?? null,
        description: s.description ?? null,
      },
    });
  }
}
