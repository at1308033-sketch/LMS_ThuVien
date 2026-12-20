import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BookCopyStatus } from '@prisma/client';
import { BookEntity } from '../../core/domain/entities/catalog.entity';
import {
  BOOK_CATALOG_REPOSITORY,
  IBookCatalogRepository,
} from '../../core/domain/ports/repository.ports';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import {
  CreateAuthorDto,
  CreateBookDto,
  CreateCategoryDto,
  CreatePublisherDto,
  UpdateBookDto,
} from './dto/catalog.dto';

@Injectable()
export class CatalogService {
  constructor(
    @Inject(BOOK_CATALOG_REPOSITORY)
    private readonly catalogRepo: IBookCatalogRepository,
    private readonly prisma: PrismaService,
    private readonly idFactory: DomainIdFactory,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async searchBooks(params: {
    q?: string;
    categoryId?: string;
    authorId?: string;
    gradeLevel?: number;
    availableOnly?: boolean;
    page?: number;
    limit?: number;
  }) {
    const { items, total } = await this.catalogRepo.search({
      keyword: params.q,
      categoryId: params.categoryId,
      authorId: params.authorId,
      gradeLevel: params.gradeLevel,
      availableOnly: params.availableOnly,
      page: params.page,
      limit: params.limit,
    });

    if (!items.length) {
      return { items: [], total, page: params.page ?? 1, limit: params.limit ?? 20 };
    }

    const ids = items.map((b) => b.id);
    const [details, copyStats] = await Promise.all([
      this.prisma.book.findMany({
        where: { id: { in: ids } },
        include: {
          category: true,
          publisher: true,
          bookAuthors: {
            include: { author: true },
            orderBy: { authorOrder: 'asc' },
          },
        },
      }),
      this.prisma.bookCopy.groupBy({
        by: ['bookId', 'status'],
        where: { bookId: { in: ids }, deletedAt: null },
        _count: { _all: true },
      }),
    ]);

    const detailMap = new Map(details.map((d) => [d.id, d]));
    const countMap = new Map<
      string,
      { totalCopies: number; availableCopies: number; reservedCopies: number; borrowedCopies: number }
    >();
    for (const row of copyStats) {
      const curr = countMap.get(row.bookId) ?? {
        totalCopies: 0,
        availableCopies: 0,
        reservedCopies: 0,
        borrowedCopies: 0,
      };
      curr.totalCopies += row._count._all;
      if (row.status === BookCopyStatus.AVAILABLE) curr.availableCopies += row._count._all;
      if (row.status === BookCopyStatus.RESERVED) curr.reservedCopies += row._count._all;
      if (row.status === BookCopyStatus.BORROWED) curr.borrowedCopies += row._count._all;
      countMap.set(row.bookId, curr);
    }

    return {
      items: items.map((entity) => {
        const d = detailMap.get(entity.id)!;
        const counts = countMap.get(entity.id) ?? {
          totalCopies: 0,
          availableCopies: 0,
          reservedCopies: 0,
          borrowedCopies: 0,
        };
        return {
          id: d.id,
          isbn: d.isbn,
          title: d.title,
          subtitle: d.subtitle,
          categoryId: d.categoryId,
          categoryName: d.category.name,
          publisherId: d.publisherId,
          publisherName: d.publisher?.name ?? null,
          publishYear: d.publishYear,
          language: d.language,
          pageCount: d.pageCount,
          recommendedGradeMin: d.recommendedGradeMin,
          recommendedGradeMax: d.recommendedGradeMax,
          coverUrl: d.coverUrl,
          description: d.description,
          authors: d.bookAuthors.map((ba) => ({
            id: ba.author.id,
            name: ba.author.name,
          })),
          ...counts,
        };
      }),
      total,
      page: params.page ?? 1,
      limit: params.limit ?? 20,
    };
  }

  async getBookDetail(id: string) {
    const book = await this.prisma.book.findUnique({
      where: { id },
      include: {
        category: true,
        publisher: true,
        bookAuthors: {
          include: { author: true },
          orderBy: { authorOrder: 'asc' },
        },
        copies: {
          where: { deletedAt: null },
          select: {
            id: true,
            copyCode: true,
            shelfLocation: true,
            status: true,
          },
          orderBy: { copyCode: 'asc' },
        },
      },
    });
    if (!book || book.deletedAt) {
      throw new NotFoundException('Không tìm thấy đầu sách.');
    }
    const availableCopies = book.copies.filter(
      (c) => c.status === BookCopyStatus.AVAILABLE,
    ).length;

    return {
      ...book,
      categoryName: book.category.name,
      publisherName: book.publisher?.name ?? null,
      authors: book.bookAuthors.map((ba) => ba.author),
      totalCopies: book.copies.length,
      availableCopies,
    };
  }

  async createBook(dto: CreateBookDto, actor: AuthenticatedUser) {
    BookEntity.validateGradeRange(dto.recommendedGradeMin, dto.recommendedGradeMax);

    const entity = new BookEntity({
      id: this.idFactory.createUuid(),
      isbn: dto.isbn?.trim() || null,
      title: dto.title.trim(),
      subtitle: dto.subtitle?.trim() || null,
      categoryId: dto.categoryId,
      publisherId: dto.publisherId ?? null,
      publishYear: dto.publishYear ?? null,
      language: dto.language?.trim() || 'Tiếng Việt',
      pageCount: dto.pageCount ?? null,
      recommendedGradeMin: dto.recommendedGradeMin ?? null,
      recommendedGradeMax: dto.recommendedGradeMax ?? null,
      coverUrl: dto.coverUrl?.trim() || null,
      description: dto.description?.trim() || null,
    });

    await this.prisma.$transaction(async (tx) => {
      await this.catalogRepo.save(entity, tx);
      await tx.bookAuthor.createMany({
        data: dto.authorIds.map((authorId, idx) => ({
          bookId: entity.id,
          authorId,
          authorOrder: idx + 1,
        })),
      });
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('BOOK_CREATE', 'Book', entity.id, actor.id, actor.email, null, {
        title: entity.title,
      }),
    );

    return this.getBookDetail(entity.id);
  }

  async updateBook(id: string, dto: UpdateBookDto, actor: AuthenticatedUser) {
    const existing = await this.catalogRepo.findById(id);
    if (!existing) throw new NotFoundException('Không tìm thấy đầu sách.');

    const prev = existing.snapshot();
    const updatedEntity = new BookEntity({
      ...prev,
      isbn: dto.isbn !== undefined ? dto.isbn?.trim() || null : prev.isbn,
      title: dto.title?.trim() ?? prev.title,
      subtitle: dto.subtitle !== undefined ? dto.subtitle?.trim() || null : prev.subtitle,
      categoryId: dto.categoryId ?? prev.categoryId,
      publisherId: dto.publisherId !== undefined ? dto.publisherId || null : prev.publisherId,
      publishYear: dto.publishYear !== undefined ? dto.publishYear : prev.publishYear,
      language: dto.language?.trim() ?? prev.language,
      pageCount: dto.pageCount !== undefined ? dto.pageCount : prev.pageCount,
      recommendedGradeMin:
        dto.recommendedGradeMin !== undefined
          ? dto.recommendedGradeMin
          : prev.recommendedGradeMin,
      recommendedGradeMax:
        dto.recommendedGradeMax !== undefined
          ? dto.recommendedGradeMax
          : prev.recommendedGradeMax,
      coverUrl: dto.coverUrl !== undefined ? dto.coverUrl?.trim() || null : prev.coverUrl,
      description:
        dto.description !== undefined ? dto.description?.trim() || null : prev.description,
    });

    await this.prisma.$transaction(async (tx) => {
      await this.catalogRepo.save(updatedEntity, tx);
      if (dto.authorIds) {
        await tx.bookAuthor.deleteMany({ where: { bookId: id } });
        await tx.bookAuthor.createMany({
          data: dto.authorIds.map((authorId, idx) => ({
            bookId: id,
            authorId,
            authorOrder: idx + 1,
          })),
        });
      }
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('BOOK_UPDATE', 'Book', id, actor.id, actor.email, { title: prev.title }, { title: updatedEntity.title }),
    );

    return this.getBookDetail(id);
  }

  async softDeleteBook(id: string, actor: AuthenticatedUser) {
    const existing = await this.catalogRepo.findById(id);
    if (!existing) throw new NotFoundException('Không tìm thấy đầu sách.');

    const busyCopyCount = await this.prisma.bookCopy.count({
      where: {
        bookId: id,
        deletedAt: null,
        status: { in: [BookCopyStatus.BORROWED, BookCopyStatus.RESERVED] },
      },
    });
    if (busyCopyCount > 0) {
      throw new ConflictException(
        'Không thể ẩn đầu sách khi vẫn còn bản sao đang mượn hoặc đang giữ chỗ.',
      );
    }

    await this.prisma.book.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('BOOK_ARCHIVE', 'Book', id, actor.id, actor.email, null, {
        title: existing.title,
      }),
    );

    return { ok: true };
  }

  listCategories() {
    return this.prisma.category.findMany({
      include: { _count: { select: { books: true } } },
      orderBy: { name: 'asc' },
    });
  }

  createCategory(dto: CreateCategoryDto) {
    return this.prisma.category.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        name: dto.name.trim(),
        parentId: dto.parentId ?? null,
        description: dto.description?.trim() || null,
      },
    });
  }

  listAuthors() {
    return this.prisma.author.findMany({
      include: { _count: { select: { bookAuthors: true } } },
      orderBy: { name: 'asc' },
    });
  }

  createAuthor(dto: CreateAuthorDto) {
    return this.prisma.author.create({
      data: {
        name: dto.name.trim(),
        nationality: dto.nationality?.trim() || null,
        biography: dto.biography?.trim() || null,
      },
    });
  }

  listPublishers() {
    return this.prisma.publisher.findMany({
      include: { _count: { select: { books: true } } },
      orderBy: { name: 'asc' },
    });
  }

  createPublisher(dto: CreatePublisherDto) {
    return this.prisma.publisher.create({
      data: {
        name: dto.name.trim(),
        address: dto.address?.trim() || null,
        phone: dto.phone?.trim() || null,
        email: dto.email?.trim() || null,
      },
    });
  }
}
