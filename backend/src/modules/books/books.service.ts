import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Book, BookStatus } from '@prisma/client';
import {
  BOOK_REPOSITORY,
  IBookRepository,
} from './repositories/book.repository.interface';
import { CreateBookDto, UpdateBookDto } from './dto/book.dto';
import {
  BookStatusMapper,
  LoanStatusMapper,
  ReservationStatusMapper,
} from '../../core/mappers/enum-label.mapper';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';

@Injectable()
export class BooksService {
  constructor(
    @Inject(BOOK_REPOSITORY)
    private readonly bookRepository: IBookRepository,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private serialize(
    book: Book & {
      supplier?: { id: string; name: string } | null;
      loanItems?: Array<{
        returnedAt?: Date | null;
        loan?: { dueDate?: Date; id?: string } | null;
      }>;
    },
  ) {
    const activeLoanItem = (book.loanItems || []).find((i) => !i.returnedAt);
    return {
      code: book.code,
      cover: book.cover,
      title: book.title,
      author: book.author,
      category: book.category,
      isbn: book.isbn,
      publishYear: book.publishYear,
      description: book.description,
      status: BookStatusMapper.toLabel(book.status),
      statusEnum: book.status,
      expectedReturnDate: activeLoanItem?.loan?.dueDate
        ? activeLoanItem.loan.dueDate.toISOString().slice(0, 10)
        : null,
      supplierId: book.supplierId,
      supplierName: book.supplier?.name ?? null,
      createdAt: book.createdAt,
      updatedAt: book.updatedAt,
    };
  }

  async findAll(query?: string, category?: string, status?: string) {
    const books =
      query || category || status
        ? await this.bookRepository.search(query, category, status)
        : await this.bookRepository.findAll();
    return books.map((b) => this.serialize(b));
  }

  async findOne(code: string) {
    const book = await this.bookRepository.findDetailById(code);
    if (!book) {
      throw new NotFoundException(`Không tìm thấy sách với mã ${code}`);
    }
    return {
      ...this.serialize(book),
      loanHistory: (book.loanItems || []).map((item: any) => ({
        loanId: item.loanId,
        readerId: item.loan?.readerId,
        readerName: item.loan?.reader?.name ?? '',
        date: item.loan?.loanDate?.toISOString().slice(0, 10),
        due: item.loan?.dueDate?.toISOString().slice(0, 10),
        status: item.loan ? LoanStatusMapper.toLabel(item.loan.status) : '',
      })),
      reservations: (book.reservations || []).map((r: any) => ({
        id: r.id,
        readerName: r.readerName,
        email: r.email,
        status: ReservationStatusMapper.toLabel(r.status),
        date: r.reservedAt.toISOString(),
      })),
    };
  }

  async create(
    dto: CreateBookDto,
    coverUrl?: string,
    actor?: AuthenticatedUser,
  ) {
    const existing = await this.bookRepository.findById(dto.code);
    if (existing) {
      throw new ConflictException(`Mã sách ${dto.code} đã tồn tại`);
    }

    const book = await this.bookRepository.create({
      code: dto.code,
      title: dto.title,
      author: dto.author,
      category: dto.category,
      isbn: dto.isbn || null,
      publishYear: dto.publishYear || null,
      description: dto.description || null,
      supplierId: dto.supplierId || null,
      cover: coverUrl ?? dto.cover ?? null,
      status: BookStatusMapper.fromInput(dto.status),
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Thêm sách mới',
        `Mã sách: ${book.code} - ${book.title}`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return this.serialize(book);
  }

  /**
   * RQ-12: Return up to 4 related books (same category or author), prioritizing available titles.
   */
  async findRelated(code: string) {
    const current = await this.bookRepository.findById(code);
    if (!current) {
      throw new NotFoundException(`Không tìm thấy sách với mã ${code}`);
    }
    const all = await this.bookRepository.findAll();
    const candidates = all
      .filter(
        (b) =>
          b.code !== current.code &&
          (b.category === current.category || b.author === current.author),
      )
      .sort((a, b) => {
        const score = (x: Book) =>
          (x.status === BookStatus.AVAILABLE ? 10 : 0) +
          (x.category === current.category ? 5 : 0) +
          (x.author === current.author ? 3 : 0);
        return score(b) - score(a);
      })
      .slice(0, 4);

    return candidates.map((b) => this.serialize(b));
  }

  async update(
    code: string,
    dto: UpdateBookDto,
    coverUrl?: string,
    actor?: AuthenticatedUser,
  ) {
    const existing = await this.bookRepository.findById(code);
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy sách với mã ${code}`);
    }

    const book = await this.bookRepository.update(code, {
      ...(dto.title !== undefined && { title: dto.title }),
      ...(dto.author !== undefined && { author: dto.author }),
      ...(dto.category !== undefined && { category: dto.category }),
      ...(dto.isbn !== undefined && { isbn: dto.isbn }),
      ...(dto.publishYear !== undefined && { publishYear: dto.publishYear }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.supplierId !== undefined && {
        supplierId: dto.supplierId || null,
      }),
      ...(dto.status !== undefined && {
        status: BookStatusMapper.fromInput(dto.status),
      }),
      ...(coverUrl !== undefined
        ? { cover: coverUrl }
        : dto.cover !== undefined
          ? { cover: dto.cover }
          : {}),
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Cập nhật sách',
        `Mã sách: ${book.code} - ${book.title}`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return this.serialize(book);
  }

  async remove(code: string, actor?: AuthenticatedUser) {
    const existing = await this.bookRepository.findDetailById(code);
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy sách với mã ${code}`);
    }
    if (existing.status === BookStatus.BORROWED) {
      throw new BadRequestException(
        `Sách ${code} hiện đang được mượn, không thể xóa.`,
      );
    }
    if (existing.loanItems?.length > 0) {
      throw new BadRequestException(
        `Sách ${code} đã có lịch sử lưu thông mượn trả. Vui lòng chuyển sang trạng thái "Bảo trì" thay vì xóa.`,
      );
    }

    await this.bookRepository.delete(code);

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Xóa sách',
        `Mã sách: ${code} - ${existing.title}`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return { message: 'Đã xóa sách thành công' };
  }
}
