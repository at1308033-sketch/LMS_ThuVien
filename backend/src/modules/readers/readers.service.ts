import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { FineStatus, LoanStatus, Prisma, Reader } from '@prisma/client';
import {
  IReaderRepository,
  READER_REPOSITORY,
} from './repositories/reader.repository.interface';
import { CreateReaderDto, UpdateReaderDto } from './dto/reader.dto';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import { BorrowingPolicyFactory } from '../../core/strategies/borrowing-policy.strategy';
import {
  FineStatusMapper,
  LoanStatusMapper,
  ReaderStatusMapper,
  ReaderTypeMapper,
} from '../../core/mappers/enum-label.mapper';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';

@Injectable()
export class ReadersService {
  constructor(
    @Inject(READER_REPOSITORY)
    private readonly readerRepository: IReaderRepository,
    private readonly idFactory: DomainIdFactory,
    private readonly borrowingPolicyFactory: BorrowingPolicyFactory,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private serialize(reader: Reader) {
    const policy = this.borrowingPolicyFactory.getPolicy(reader.type);
    return {
      id: reader.id,
      name: reader.name,
      card: reader.card,
      phone: reader.phone,
      email: reader.email,
      type: ReaderTypeMapper.toLabel(reader.type),
      typeEnum: reader.type,
      status: ReaderStatusMapper.toLabel(reader.status),
      statusEnum: reader.status,
      maxConcurrentBooks: policy.maxConcurrentBooks,
      defaultLoanDays: policy.defaultLoanDays,
      createdAt: reader.createdAt,
      updatedAt: reader.updatedAt,
    };
  }

  private handleUniqueError(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      const fields = (error.meta?.target as string[]) || [];
      if (fields.includes('email')) {
        throw new ConflictException('Email độc giả này đã được đăng ký.');
      }
      if (fields.includes('card')) {
        throw new ConflictException('Số thẻ thư viện này đã tồn tại.');
      }
      throw new ConflictException('Thông tin độc giả bị trùng lặp.');
    }
    throw error;
  }

  async findAll() {
    const readers = await this.readerRepository.findAll();
    return readers.map((r) => this.serialize(r));
  }

  async findOne(id: string) {
    const reader = await this.readerRepository.findDetailById(id);
    if (!reader) {
      throw new NotFoundException(`Không tìm thấy độc giả ${id}`);
    }

    const activeLoans = (reader.loans || []).filter(
      (l: any) => l.status !== LoanStatus.RETURNED,
    );
    const currentlyBorrowedBooks = activeLoans.reduce(
      (sum: number, l: any) => sum + (l.items?.length ?? 0),
      0,
    );
    const unpaidFinesTotal = (reader.fines || [])
      .filter((f: any) => f.status === FineStatus.UNPAID)
      .reduce((sum: number, f: any) => sum + f.amount, 0);

    return {
      ...this.serialize(reader),
      currentlyBorrowedBooks,
      unpaidFinesTotal,
      loans: (reader.loans || []).map((loan: any) => ({
        id: loan.id,
        date: loan.loanDate.toISOString().slice(0, 10),
        due: loan.dueDate.toISOString().slice(0, 10),
        returnDate: loan.returnDate
          ? loan.returnDate.toISOString().slice(0, 10)
          : null,
        status: LoanStatusMapper.toLabel(loan.status),
        books: (loan.items || []).map((item: any) => item.bookCode),
        bookTitles: (loan.items || []).map(
          (item: any) => item.book?.title ?? item.bookCode,
        ),
      })),
      fines: (reader.fines || []).map((fine: any) => ({
        id: fine.id,
        loanId: fine.loanId,
        amount: fine.amount,
        reason: fine.reason,
        status: FineStatusMapper.toLabel(fine.status),
        date: fine.issuedDate.toISOString().slice(0, 10),
      })),
    };
  }

  async create(dto: CreateReaderDto, actor?: AuthenticatedUser) {
    const id = dto.id || this.idFactory.createId('RD');
    const existing = await this.readerRepository.findById(id);
    if (existing) {
      throw new ConflictException(`Mã độc giả ${id} đã tồn tại`);
    }

    try {
      const reader = await this.readerRepository.create({
        id,
        name: dto.name,
        card: dto.card || this.idFactory.createLibraryCardNumber(),
        phone: dto.phone,
        email: dto.email,
        type: ReaderTypeMapper.fromInput(dto.type),
        status: ReaderStatusMapper.fromInput(dto.status),
      });

      this.eventEmitter.emit(
        DomainEvents.AUDIT_RECORDED,
        new AuditEventPayload(
          'Thêm độc giả',
          `Mã độc giả: ${reader.id} - ${reader.name}`,
          actor?.name ?? 'System',
          actor?.email,
          actor?.id,
        ),
      );

      return this.serialize(reader);
    } catch (error) {
      this.handleUniqueError(error);
    }
  }

  async update(id: string, dto: UpdateReaderDto, actor?: AuthenticatedUser) {
    const existing = await this.readerRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy độc giả ${id}`);
    }

    try {
      const reader = await this.readerRepository.update(id, {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.card !== undefined && { card: dto.card }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.email !== undefined && { email: dto.email }),
        ...(dto.type !== undefined && {
          type: ReaderTypeMapper.fromInput(dto.type),
        }),
        ...(dto.status !== undefined && {
          status: ReaderStatusMapper.fromInput(dto.status),
        }),
      });

      this.eventEmitter.emit(
        DomainEvents.AUDIT_RECORDED,
        new AuditEventPayload(
          'Cập nhật độc giả',
          `Mã độc giả: ${reader.id} - ${reader.name} (${ReaderStatusMapper.toLabel(reader.status)})`,
          actor?.name ?? 'System',
          actor?.email,
          actor?.id,
        ),
      );

      return this.serialize(reader);
    } catch (error) {
      this.handleUniqueError(error);
    }
  }

  async remove(id: string, actor?: AuthenticatedUser) {
    const existing = await this.readerRepository.findDetailById(id);
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy độc giả ${id}`);
    }
    if (existing.loans?.length > 0 || existing.fines?.length > 0) {
      throw new BadRequestException(
        'Không thể xóa độc giả đã có lịch sử mượn trả hoặc tiền phạt. Hãy khóa thẻ thay thế.',
      );
    }

    await this.readerRepository.delete(id);

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Xóa độc giả',
        `Mã độc giả: ${id} - ${existing.name}`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return { message: 'Đã xóa độc giả thành công' };
  }
}
