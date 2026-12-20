import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BookCopyCondition, BookCopyStatus } from '@prisma/client';
import {
  BOOK_COPY_REPOSITORY,
  IBookCopyRepository,
} from '../../core/domain/ports/repository.ports';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import {
  BOOK_COPY_STATUS_LABELS,
  PHYSICAL_CONDITION_LABELS,
} from '../../core/mappers/enum-label.mapper';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { CreateBookCopiesDto, UpdateBookCopyDto } from './dto/inventory.dto';

@Injectable()
export class InventoryService {
  constructor(
    @Inject(BOOK_COPY_REPOSITORY) private readonly copyRepo: IBookCopyRepository,
    private readonly prisma: PrismaService,
    private readonly idFactory: DomainIdFactory,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async listCopies(params: {
    bookId?: string;
    status?: BookCopyStatus;
    condition?: BookCopyCondition;
    q?: string;
  }) {
    const q = params.q?.trim();
    const rows = await this.prisma.bookCopy.findMany({
      where: {
        deletedAt: null,
        ...(params.bookId ? { bookId: params.bookId } : {}),
        ...(params.status ? { status: params.status } : {}),
        ...(params.condition ? { condition: params.condition } : {}),
        ...(q
          ? {
              OR: [
                { copyCode: { contains: q, mode: 'insensitive' } },
                { shelfLocation: { contains: q, mode: 'insensitive' } },
                { book: { title: { contains: q, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        book: {
          select: {
            id: true,
            title: true,
            isbn: true,
            category: { select: { name: true } },
          },
        },
      },
      orderBy: [{ book: { title: 'asc' } }, { copyCode: 'asc' }],
    });

    return rows.map((r) => ({
      ...r,
      unitPrice: r.unitPrice ? Number(r.unitPrice) : null,
      statusLabel: BOOK_COPY_STATUS_LABELS[r.status] ?? r.status,
      conditionLabel: PHYSICAL_CONDITION_LABELS[r.condition] ?? r.condition,
      bookTitle: r.book.title,
      categoryName: r.book.category.name,
    }));
  }

  async findByCopyCode(copyCode: string) {
    const row = await this.prisma.bookCopy.findUnique({
      where: { copyCode: copyCode.trim().toUpperCase() },
      include: { book: { select: { id: true, title: true } } },
    });
    if (!row || row.deletedAt) {
      throw new NotFoundException(`Không tìm thấy bản sao có mã ${copyCode}.`);
    }
    return {
      ...row,
      unitPrice: row.unitPrice ? Number(row.unitPrice) : null,
      bookTitle: row.book.title,
    };
  }

  async addCopies(dto: CreateBookCopiesDto, actor: AuthenticatedUser) {
    const book = await this.prisma.book.findUnique({ where: { id: dto.bookId } });
    if (!book || book.deletedAt) {
      throw new NotFoundException('Không tìm thấy đầu sách tương ứng.');
    }

    const quantity = dto.quantity ?? 1;
    const existingCount = await this.prisma.bookCopy.count({
      where: { bookId: dto.bookId },
    });
    const prefix = book.title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 4)
      .toUpperCase() || 'BK';

    const created: any[] = [];
    await this.prisma.$transaction(async (tx) => {
      for (let i = 0; i < quantity; i++) {
        const barcode =
          quantity === 1 && dto.copyCode?.trim()
            ? dto.copyCode.trim().toUpperCase()
            : this.idFactory.createCopyBarcode(prefix, existingCount + i + 1).getValue();

        const dup = await tx.bookCopy.findUnique({ where: { copyCode: barcode } });
        if (dup) {
          throw new ConflictException(`Mã bản sao ${barcode} đã tồn tại.`);
        }

        const row = await tx.bookCopy.create({
          data: {
            bookId: dto.bookId,
            copyCode: barcode,
            shelfLocation: dto.shelfLocation?.trim() || null,
            condition: dto.condition ?? BookCopyCondition.GOOD,
            status: BookCopyStatus.AVAILABLE,
            acquisitionSource: dto.acquisitionSource?.trim() || null,
            acquiredAt: dto.acquiredAt ? new Date(dto.acquiredAt) : new Date(),
            unitPrice: dto.unitPrice ?? null,
            notes: dto.notes?.trim() || null,
          },
        });
        created.push(row);
      }
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('COPY_BATCH_ADD', 'BookCopy', dto.bookId, actor.id, actor.email, null, {
        bookTitle: book.title,
        addedCount: created.length,
        copyCodes: created.map((c) => c.copyCode),
      }),
    );

    return { addedCount: created.length, copies: created };
  }

  async updateCopy(id: string, dto: UpdateBookCopyDto, actor: AuthenticatedUser) {
    const entity = await this.copyRepo.findById(id);
    if (!entity) throw new NotFoundException('Không tìm thấy bản sao sách.');

    if (
      (entity.status === 'BORROWED' || entity.status === 'RESERVED') &&
      dto.status &&
      dto.status !== (entity.status as unknown as BookCopyStatus)
    ) {
      throw new ConflictException(
        'Không thể đổi trực tiếp trạng thái bản sao đang mượn hoặc đang giữ chỗ; hãy xử lý qua quầy giao/trả.',
      );
    }

    const updated = await this.prisma.bookCopy.update({
      where: { id },
      data: {
        ...(dto.shelfLocation !== undefined ? { shelfLocation: dto.shelfLocation?.trim() || null } : {}),
        ...(dto.condition ? { condition: dto.condition } : {}),
        ...(dto.status ? { status: dto.status } : {}),
        ...(dto.acquisitionSource !== undefined ? { acquisitionSource: dto.acquisitionSource?.trim() || null } : {}),
        ...(dto.unitPrice !== undefined ? { unitPrice: dto.unitPrice } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes?.trim() || null } : {}),
      },
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('COPY_UPDATE', 'BookCopy', id, actor.id, actor.email, { status: entity.status }, { status: updated.status, condition: updated.condition }),
    );
    return {
      ...updated,
      unitPrice: updated.unitPrice ? Number(updated.unitPrice) : null,
    };
  }

  async restoreDamagedCopy(id: string, actor: AuthenticatedUser) {
    const entity = await this.copyRepo.findById(id);
    if (!entity) throw new NotFoundException('Không tìm thấy bản sao sách.');
    entity.restoreFromDamaged();
    await this.copyRepo.save(entity);

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('COPY_RESTORE', 'BookCopy', id, actor.id, actor.email, { status: 'DAMAGED' }, { status: 'AVAILABLE' }),
    );
    return this.prisma.bookCopy.findUnique({ where: { id } });
  }
}
