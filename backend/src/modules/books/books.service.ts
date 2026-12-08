import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Book } from '@prisma/client';
import {
  BOOK_REPOSITORY,
  IBookRepository,
} from './repositories/book.repository.interface';
import { CreateBookDto, UpdateBookDto } from './dto/book.dto';
import { BookStatusMapper } from '../../core/mappers/enum-label.mapper';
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

  private serialize(book: Book & { supplier?: { id: string; name: string } | null }) {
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
    const book = await this.bookRepository.findById(code);
    if (!book) {
      throw new NotFoundException(`Không tìm thấy sách với mã ${code}`);
    }
    return this.serialize(book);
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
    const existing = await this.bookRepository.findById(code);
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy sách với mã ${code}`);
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
