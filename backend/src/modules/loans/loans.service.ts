import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  BookStatus,
  FineStatus,
  LoanStatus,
  NotificationType,
  ReaderStatus,
  ReservationStatus,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import { BookStateFactory } from '../../core/states/book.state';
import { LoanStateFactory } from '../../core/states/loan.state';
import { FineStrategyFactory } from '../../core/strategies/fine-calculation.strategy';
import { BorrowingPolicyFactory } from '../../core/strategies/borrowing-policy.strategy';
import {
  FineStatusMapper,
  LoanStatusMapper,
  ReaderTypeMapper,
} from '../../core/mappers/enum-label.mapper';
import {
  AuditEventPayload,
  DomainEvents,
  NotificationEventPayload,
} from '../../core/events/domain-events';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { ReturnLoanItemsDto, CreateLoanDto, UpdateLoanDto } from './dto/loan.dto';

@Injectable()
export class LoansService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idFactory: DomainIdFactory,
    private readonly bookStateFactory: BookStateFactory,
    private readonly loanStateFactory: LoanStateFactory,
    private readonly fineStrategyFactory: FineStrategyFactory,
    private readonly borrowingPolicyFactory: BorrowingPolicyFactory,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private serialize(loan: any) {
    const now = new Date();
    const isOverdue =
      loan.status !== LoanStatus.RETURNED && new Date(loan.dueDate) < now;
    const effectiveStatus = isOverdue ? LoanStatus.OVERDUE : loan.status;
    const overdueDays = isOverdue
      ? Math.max(
          0,
          Math.floor(
            (now.getTime() - new Date(loan.dueDate).getTime()) / 86400000,
          ),
        )
      : 0;

    return {
      id: loan.id,
      readerId: loan.readerId,
      readerName: loan.reader?.name ?? '',
      readerType: loan.reader
        ? ReaderTypeMapper.toLabel(loan.reader.type)
        : undefined,
      readerTypeEnum: loan.reader?.type,
      date: loan.loanDate.toISOString().slice(0, 10),
      due: loan.dueDate.toISOString().slice(0, 10),
      returnDate: loan.returnDate
        ? loan.returnDate.toISOString().slice(0, 10)
        : null,
      renewCount: loan.renewCount,
      status: LoanStatusMapper.toLabel(effectiveStatus),
      statusEnum: effectiveStatus,
      overdueDays,
      notes: loan.notes,
      books: (loan.items || []).map((item: any) => item.bookCode),
      bookDetails: (loan.items || []).map((item: any) => ({
        code: item.bookCode,
        title: item.book?.title ?? item.bookCode,
        author: item.book?.author ?? '',
        cover: item.book?.cover ?? null,
        returned: Boolean(item.returnedAt),
        returnedAt: item.returnedAt ? item.returnedAt.toISOString() : null,
      })),
      createdAt: loan.createdAt,
    };
  }

  async findAll() {
    const loans = await this.prisma.loan.findMany({
      orderBy: [{ loanDate: 'desc' }, { createdAt: 'desc' }],
      include: {
        reader: true,
        items: { include: { book: true } },
      },
    });
    return loans.map((l) => this.serialize(l));
  }

  async findOne(id: string) {
    const loan = await this.prisma.loan.findUnique({
      where: { id },
      include: {
        reader: true,
        items: { include: { book: true } },
        fines: { orderBy: { issuedDate: 'desc' } },
      },
    });
    if (!loan) {
      throw new NotFoundException(`Không tìm thấy phiếu mượn ${id}`);
    }
    return {
      ...this.serialize(loan),
      fines: (loan.fines || []).map((f) => ({
        id: f.id,
        loanId: f.loanId,
        readerId: f.readerId,
        readerName: loan.reader?.name ?? '',
        amount: f.amount,
        reason: f.reason,
        status: FineStatusMapper.toLabel(f.status),
        date: f.issuedDate.toISOString().slice(0, 10),
      })),
    };
  }

  async previewReturnFine(id: string, damagedBooks = 0) {
    const loan = await this.prisma.loan.findUnique({
      where: { id },
      include: { reader: true, items: true },
    });
    if (!loan) {
      throw new NotFoundException(`Không tìm thấy phiếu mượn ${id}`);
    }
    const now = new Date();
    const overdueDays = Math.max(
      0,
      Math.floor((now.getTime() - new Date(loan.dueDate).getTime()) / 86400000),
    );
    const strategy = this.fineStrategyFactory.getStrategy(loan.reader.type);
    return {
      loanId: loan.id,
      readerName: loan.reader.name,
      overdueDays,
      bookCount: loan.items.length,
      ...strategy.calculate({
        overdueDays,
        bookCount: loan.items.length,
        damagedBooks,
      }),
    };
  }

  async create(dto: CreateLoanDto, actor?: AuthenticatedUser) {
    const loanDate = new Date(dto.date);
    const dueDate = new Date(dto.due);
    if (dueDate <= loanDate) {
      throw new BadRequestException('Ngày hẹn trả phải lớn hơn ngày mượn.');
    }

    const reader = await this.prisma.reader.findUnique({
      where: { id: dto.readerId },
      include: {
        loans: {
          where: { status: { not: LoanStatus.RETURNED } },
          include: { items: true },
        },
        fines: {
          where: { status: FineStatus.UNPAID },
        },
      },
    });
    if (!reader) {
      throw new NotFoundException(`Không tìm thấy độc giả ${dto.readerId}`);
    }
    if (reader.status === ReaderStatus.LOCKED) {
      throw new BadRequestException(
        `Thẻ độc giả ${reader.name} hiện đang bị khóa, không thể mượn sách.`,
      );
    }

    // Business Rule 1: Block borrowing if reader has unpaid fines
    const unpaidTotal = reader.fines.reduce((sum, f) => sum + f.amount, 0);
    if (unpaidTotal > 0) {
      throw new BadRequestException(
        `Độc giả ${reader.name} đang nợ ${unpaidTotal.toLocaleString('vi-VN')}đ tiền phạt chưa thanh toán. Vui lòng thu phạt trước khi cho mượn mới.`,
      );
    }

    // Business Rule 2 (Strategy Pattern): Enforce borrowing quota by reader type
    const uniqueBookCodes = [...new Set(dto.books)];
    const policy = this.borrowingPolicyFactory.getPolicy(reader.type);
    const currentBorrowedCount = reader.loans.reduce(
      (sum, l) => sum + l.items.length,
      0,
    );
    if (currentBorrowedCount + uniqueBookCodes.length > policy.maxConcurrentBooks) {
      throw new BadRequestException(
        `Độc giả nhóm "${policy.label}" chỉ được mượn tối đa ${policy.maxConcurrentBooks} cuốn cùng lúc (hiện đang mượn ${currentBorrowedCount} cuốn).`,
      );
    }

    const books = await this.prisma.book.findMany({
      where: { code: { in: uniqueBookCodes } },
    });

    if (books.length !== uniqueBookCodes.length) {
      throw new BadRequestException('Một hoặc nhiều mã sách không tồn tại.');
    }

    // State Pattern check: validate every book is allowed to transition to BORROWED
    for (const book of books) {
      const bookState = this.bookStateFactory.getState(book.status);
      bookState.assertCanBorrow(book.code);
    }

    const loanId = dto.id || this.idFactory.createId('LN');

    const createdLoan = await this.prisma.$transaction(async (tx) => {
      const loan = await tx.loan.create({
        data: {
          id: loanId,
          readerId: reader.id,
          createdById: actor?.id ?? null,
          loanDate,
          dueDate,
          status: LoanStatus.BORROWED,
          notes: dto.notes || null,
          items: {
            create: uniqueBookCodes.map((bookCode) => ({ bookCode })),
          },
        },
        include: {
          reader: true,
          items: { include: { book: true } },
        },
      });

      await tx.book.updateMany({
        where: { code: { in: uniqueBookCodes } },
        data: { status: BookStatus.BORROWED },
      });

      return loan;
    });

    // Observer Pattern: Emit domain events for audit & notification
    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Tạo phiếu mượn',
        `Phiếu ${createdLoan.id} - Độc giả: ${reader.name} (${uniqueBookCodes.join(', ')})`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );
    this.eventEmitter.emit(
      DomainEvents.NOTIFICATION_CREATED,
      new NotificationEventPayload(
        'Phiếu mượn mới',
        `${reader.name} vừa mượn ${uniqueBookCodes.length} cuốn sách (Mã phiếu: ${createdLoan.id}).`,
        NotificationType.INFO,
      ),
    );

    return this.serialize(createdLoan);
  }

  async update(id: string, dto: UpdateLoanDto, actor?: AuthenticatedUser) {
    const existing = await this.prisma.loan.findUnique({
      where: { id },
      include: {
        reader: true,
        items: { include: { book: true } },
      },
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy phiếu mượn ${id}`);
    }

    const now = new Date();
    const currentEffectiveStatus =
      existing.status !== LoanStatus.RETURNED &&
      new Date(existing.dueDate) < now
        ? LoanStatus.OVERDUE
        : existing.status;

    const currentLoanState = this.loanStateFactory.getState(
      currentEffectiveStatus,
    );

    const isReturning =
      dto.status !== undefined &&
      LoanStatusMapper.fromInput(dto.status) === LoanStatus.RETURNED;
    const isRenewing = dto.due !== undefined && !isReturning;

    if (isReturning) {
      currentLoanState.assertCanReturn();
    } else if (isRenewing) {
      currentLoanState.assertCanRenew(existing.renewCount);
      if (existing.reader.status === ReaderStatus.LOCKED) {
        throw new BadRequestException(
          `Thẻ độc giả ${existing.reader.name} hiện đang bị khóa, không thể gia hạn phiếu mượn.`,
        );
      }
      if (new Date(dto.due!) <= new Date(existing.dueDate)) {
        throw new BadRequestException('Hạn trả mới phải lớn hơn hạn trả hiện tại.');
      }
      const bookCodes = existing.items.map((item) => item.bookCode);
      const blockingReservation = await this.prisma.reservation.findFirst({
        where: {
          bookCode: { in: bookCodes },
          status: ReservationStatus.PENDING,
          email: { not: existing.reader.email },
        },
      });
      if (blockingReservation) {
        throw new BadRequestException(
          `Không thể gia hạn vì sách ${blockingReservation.bookCode} đang có bạn đọc khác đặt trước (${blockingReservation.readerName}).`,
        );
      }
    }

    let generatedFine: any = null;
    let waitingReservations: any[] = [];

    const updatedLoan = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.loan.update({
        where: { id },
        data: {
          ...(dto.due !== undefined && {
            dueDate: new Date(dto.due),
            renewCount: existing.renewCount + 1,
            status: LoanStatus.BORROWED,
          }),
          ...(isReturning && {
            status: LoanStatus.RETURNED,
            returnDate: now,
          }),
          ...(dto.notes !== undefined && { notes: dto.notes }),
        },
        include: {
          reader: true,
          items: { include: { book: true } },
        },
      });

      if (isReturning) {
        const bookCodes = existing.items.map((item) => item.bookCode);
        await tx.loanItem.updateMany({
          where: { loanId: id },
          data: { returnedAt: now },
        });
        await tx.book.updateMany({
          where: { code: { in: bookCodes } },
          data: { status: BookStatus.AVAILABLE },
        });

        waitingReservations = await tx.reservation.findMany({
          where: {
            bookCode: { in: bookCodes },
            status: ReservationStatus.PENDING,
          },
          include: { book: true },
        });

        // Strategy Pattern: Automatically evaluate overdue/damage fine
        if (dto.autoCreateFine !== false) {
          const overdueDays = Math.max(
            0,
            Math.floor(
              (now.getTime() - new Date(existing.dueDate).getTime()) / 86400000,
            ),
          );
          const strategy = this.fineStrategyFactory.getStrategy(
            existing.reader.type,
          );
          const calc = strategy.calculate({
            overdueDays,
            bookCount: bookCodes.length,
            damagedBooks: dto.damagedBooks ?? 0,
          });

          if (calc.amount > 0) {
            generatedFine = await tx.fine.create({
              data: {
                id: this.idFactory.createId('FN'),
                loanId: id,
                readerId: existing.readerId,
                amount: calc.amount,
                reason: calc.reason,
                status: FineStatus.UNPAID,
                issuedDate: now,
              },
            });
          }
        }
      }

      return updated;
    });

    if (isReturning) {
      this.eventEmitter.emit(
        DomainEvents.AUDIT_RECORDED,
        new AuditEventPayload(
          'Trả sách',
          `Phiếu mượn: ${id} - Độc giả: ${existing.reader.name}${generatedFine ? ` (Phát sinh phạt ${generatedFine.amount.toLocaleString('vi-VN')}đ)` : ''}`,
          actor?.name ?? 'System',
          actor?.email,
          actor?.id,
        ),
      );
      this.eventEmitter.emit(
        DomainEvents.NOTIFICATION_CREATED,
        new NotificationEventPayload(
          'Hoàn tất trả sách',
          `Phiếu mượn ${id} của ${existing.reader.name} đã được trả.${generatedFine ? ` Phát sinh phạt ${generatedFine.amount.toLocaleString('vi-VN')}đ.` : ''}`,
          generatedFine ? NotificationType.WARNING : NotificationType.SUCCESS,
        ),
      );

      // Alert librarian about readers waiting in Reservation queue for returned books
      for (const res of waitingReservations) {
        this.eventEmitter.emit(
          DomainEvents.NOTIFICATION_CREATED,
          new NotificationEventPayload(
            `Sách đặt trước ${res.bookCode} đã có sẵn`,
            `Cuốn "${res.book?.title ?? res.bookCode}" vừa được trả. Vui lòng thông báo cho độc giả ${res.readerName} (${res.email}) đến nhận sách.`,
            NotificationType.INFO,
          ),
        );
      }
    } else if (isRenewing) {
      this.eventEmitter.emit(
        DomainEvents.AUDIT_RECORDED,
        new AuditEventPayload(
          'Gia hạn phiếu mượn',
          `Phiếu mượn: ${id}, Hạn mới: ${dto.due}`,
          actor?.name ?? 'System',
          actor?.email,
          actor?.id,
        ),
      );
    } else {
      this.eventEmitter.emit(
        DomainEvents.AUDIT_RECORDED,
        new AuditEventPayload(
          'Cập nhật phiếu mượn',
          `Phiếu mượn: ${id}`,
          actor?.name ?? 'System',
          actor?.email,
          actor?.id,
        ),
      );
    }

    return {
      ...this.serialize(updatedLoan),
      generatedFine,
      waitingReservationsCount: waitingReservations.length,
    };
  }

  /**
   * UC-05 / Section 5.6.6: Partial item-by-item book return within a multi-book loan.
   */
  async returnItems(
    id: string,
    dto: ReturnLoanItemsDto,
    actor?: AuthenticatedUser,
  ) {
    const existing = await this.prisma.loan.findUnique({
      where: { id },
      include: { reader: true, items: { include: { book: true } } },
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy phiếu mượn ${id}`);
    }
    this.loanStateFactory.getState(existing.status).assertCanReturn();

    const unreturnedCodes = new Set(
      existing.items.filter((i) => !i.returnedAt).map((i) => i.bookCode),
    );
    const targetCodes = [...new Set(dto.bookCodes)].filter((c) =>
      unreturnedCodes.has(c),
    );
    if (targetCodes.length === 0) {
      throw new BadRequestException(
        'Các cuốn sách được chọn đã được trả trước đó hoặc không thuộc phiếu này.',
      );
    }

    const now = new Date();
    const allReturnedAfter = targetCodes.length === unreturnedCodes.size;
    let generatedFine: any = null;
    let waitingReservations: any[] = [];

    const updatedLoan = await this.prisma.$transaction(async (tx) => {
      await tx.loanItem.updateMany({
        where: { loanId: id, bookCode: { in: targetCodes } },
        data: { returnedAt: now },
      });
      await tx.book.updateMany({
        where: { code: { in: targetCodes } },
        data: { status: BookStatus.AVAILABLE },
      });

      waitingReservations = await tx.reservation.findMany({
        where: {
          bookCode: { in: targetCodes },
          status: ReservationStatus.PENDING,
        },
        include: { book: true },
      });

      if (dto.autoCreateFine !== false) {
        const overdueDays = Math.max(
          0,
          Math.floor(
            (now.getTime() - new Date(existing.dueDate).getTime()) / 86400000,
          ),
        );
        const strategy = this.fineStrategyFactory.getStrategy(
          existing.reader.type,
        );
        const calc = strategy.calculate({
          overdueDays,
          bookCount: targetCodes.length,
          damagedBooks: dto.damagedBooks ?? 0,
        });
        if (calc.amount > 0) {
          generatedFine = await tx.fine.create({
            data: {
              id: this.idFactory.createId('FN'),
              loanId: id,
              readerId: existing.readerId,
              amount: calc.amount,
              reason: `${calc.reason} (Sách: ${targetCodes.join(', ')})`,
              status: FineStatus.UNPAID,
              issuedDate: now,
            },
          });
        }
      }

      return tx.loan.update({
        where: { id },
        data: allReturnedAfter
          ? { status: LoanStatus.RETURNED, returnDate: now }
          : {},
        include: { reader: true, items: { include: { book: true } } },
      });
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        allReturnedAfter ? 'Trả sách (hoàn tất phiếu)' : 'Trả sách từng phần',
        `Phiếu ${id} - Đã trả: ${targetCodes.join(', ')}${generatedFine ? ` (Phạt ${generatedFine.amount.toLocaleString('vi-VN')}đ)` : ''}`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    for (const res of waitingReservations) {
      this.eventEmitter.emit(
        DomainEvents.NOTIFICATION_CREATED,
        new NotificationEventPayload(
          `Sách đặt trước ${res.bookCode} đã có sẵn`,
          `Cuốn "${res.book?.title ?? res.bookCode}" vừa được trả. Vui lòng thông báo cho ${res.readerName} (${res.email}).`,
          NotificationType.INFO,
        ),
      );
    }

    return {
      ...this.serialize(updatedLoan),
      returnedBookCodes: targetCodes,
      allReturned: allReturnedAfter,
      generatedFine,
      waitingReservationsCount: waitingReservations.length,
    };
  }

  /**
   * RQ-15: Allow librarian to cancel a mistakenly created loan within 10 minutes of creation.
   */
  async cancelWithinGraceWindow(id: string, actor?: AuthenticatedUser) {
    const existing = await this.prisma.loan.findUnique({
      where: { id },
      include: { reader: true, items: true },
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy phiếu mượn ${id}`);
    }
    if (existing.status === LoanStatus.RETURNED) {
      throw new BadRequestException('Phiếu mượn đã trả sách, không thể hủy.');
    }

    const elapsedMs = Date.now() - new Date(existing.createdAt).getTime();
    const tenMinutesMs = 10 * 60 * 1000;
    if (elapsedMs > tenMinutesMs) {
      throw new BadRequestException(
        'Chỉ được phép hủy phiếu mượn trong vòng 10 phút đầu sau khi tạo (RQ-15). Hãy dùng chức năng Trả sách.',
      );
    }

    const bookCodes = existing.items.map((item) => item.bookCode);
    await this.prisma.$transaction(async (tx) => {
      await tx.loan.delete({ where: { id } });
      if (bookCodes.length > 0) {
        await tx.book.updateMany({
          where: { code: { in: bookCodes } },
          data: { status: BookStatus.AVAILABLE },
        });
      }
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Hủy phiếu mượn (trong 10 phút)',
        `Hủy phiếu ${id} của ${existing.reader?.name ?? existing.readerId} (Hoàn sách: ${bookCodes.join(', ')})`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return {
      message: `Đã hủy phiếu mượn ${id} và hoàn lại trạng thái Sẵn sàng cho ${bookCodes.length} cuốn sách.`,
    };
  }
}
