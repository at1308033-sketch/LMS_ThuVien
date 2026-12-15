import {
  BadRequestException,
  ForbiddenException,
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
import { BorrowingPolicyFactory } from '../../core/strategies/borrowing-policy.strategy';
import { NotificationDispatcherService } from '../../core/strategies/notification-channel.strategy';
import {
  BookStatusMapper,
  FineStatusMapper,
  LoanStatusMapper,
  ReaderStatusMapper,
  ReaderTypeMapper,
  ReservationStatusMapper,
} from '../../core/mappers/enum-label.mapper';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';

@Injectable()
export class PortalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idFactory: DomainIdFactory,
    private readonly bookStateFactory: BookStateFactory,
    private readonly loanStateFactory: LoanStateFactory,
    private readonly borrowingPolicyFactory: BorrowingPolicyFactory,
    private readonly notificationDispatcher: NotificationDispatcherService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private assertReaderId(readerId?: string): string {
    if (!readerId) {
      throw new ForbiddenException(
        'Tài khoản hiện tại không phải là tài khoản Độc giả.',
      );
    }
    return readerId;
  }

  async getMyOverview(readerId?: string) {
    const id = this.assertReaderId(readerId);
    const reader = await this.prisma.reader.findUnique({
      where: { id },
      include: {
        loans: {
          orderBy: { loanDate: 'desc' },
          include: { items: { include: { book: true } } },
        },
        fines: { orderBy: { issuedDate: 'desc' } },
        reservations: {
          orderBy: { reservedAt: 'desc' },
          include: { book: true },
        },
      },
    });
    if (!reader) {
      throw new NotFoundException('Không tìm thấy hồ sơ độc giả.');
    }

    const policy = this.borrowingPolicyFactory.getPolicy(reader.type);
    const now = new Date();
    const activeLoans = reader.loans.filter(
      (l) => l.status !== LoanStatus.RETURNED,
    );
    const currentlyBorrowedBooks = activeLoans.reduce(
      (sum, l) => sum + l.items.filter((i) => !i.returnedAt).length,
      0,
    );
    const unpaidFinesTotal = reader.fines
      .filter((f) => f.status === FineStatus.UNPAID)
      .reduce((sum, f) => sum + f.amount, 0);

    return {
      reader: {
        id: reader.id,
        name: reader.name,
        card: reader.card,
        studentCode: reader.studentCode ?? null,
        faculty: reader.faculty ?? null,
        email: reader.email,
        phone: reader.phone,
        type: ReaderTypeMapper.toLabel(reader.type),
        typeEnum: reader.type,
        status: ReaderStatusMapper.toLabel(reader.status),
        maxConcurrentBooks: policy.maxConcurrentBooks,
        defaultLoanDays: policy.defaultLoanDays,
        currentlyBorrowedBooks,
        unpaidFinesTotal,
      },
      loans: reader.loans.map((l) => {
        const isOverdue =
          l.status !== LoanStatus.RETURNED && new Date(l.dueDate) < now;
        const effectiveStatus = isOverdue ? LoanStatus.OVERDUE : l.status;
        return {
          id: l.id,
          date: l.loanDate.toISOString().slice(0, 10),
          due: l.dueDate.toISOString().slice(0, 10),
          returnDate: l.returnDate
            ? l.returnDate.toISOString().slice(0, 10)
            : null,
          renewCount: l.renewCount,
          status: LoanStatusMapper.toLabel(effectiveStatus),
          books: l.items.map((item) => ({
            code: item.bookCode,
            title: item.book?.title ?? item.bookCode,
            author: item.book?.author ?? '',
            cover: item.book?.cover ?? null,
            returned: Boolean(item.returnedAt),
          })),
        };
      }),
      reservations: reader.reservations.map((r) => ({
        id: r.id,
        bookCode: r.bookCode,
        bookTitle: r.book?.title ?? r.bookCode,
        bookStatus: r.book ? BookStatusMapper.toLabel(r.book.status) : '',
        status: ReservationStatusMapper.toLabel(r.status),
        date: r.reservedAt.toISOString(),
      })),
      fines: reader.fines.map((f) => ({
        id: f.id,
        loanId: f.loanId,
        amount: f.amount,
        reason: f.reason,
        status: FineStatusMapper.toLabel(f.status),
        date: f.issuedDate.toISOString().slice(0, 10),
      })),
    };
  }

  /**
   * RQ-12: Personalized book recommendations based on reader's borrowing history
   * (preferred categories & authors), with fallback to available popular books.
   */
  async getRecommendations(readerId?: string) {
    const id = this.assertReaderId(readerId);
    const pastItems = await this.prisma.loanItem.findMany({
      where: { loan: { readerId: id } },
      include: { book: true },
    });

    const borrowedCodes = new Set(pastItems.map((i) => i.bookCode));
    const categoryFreq = new Map<string, number>();
    const authorFreq = new Map<string, number>();

    for (const item of pastItems) {
      if (item.book?.category) {
        categoryFreq.set(
          item.book.category,
          (categoryFreq.get(item.book.category) ?? 0) + 1,
        );
      }
      if (item.book?.author) {
        authorFreq.set(
          item.book.author,
          (authorFreq.get(item.book.author) ?? 0) + 1,
        );
      }
    }

    const candidates = await this.prisma.book.findMany({
      where: {
        status: BookStatus.AVAILABLE,
        code: { notIn: Array.from(borrowedCodes) },
      },
      include: { _count: { select: { loanItems: true } } },
    });

    const scored = candidates.map((b) => {
      const catScore = (categoryFreq.get(b.category) ?? 0) * 10;
      const authorScore = (authorFreq.get(b.author) ?? 0) * 6;
      const popScore = b._count.loanItems;
      const reason =
        catScore > 0
          ? `Cùng thể loại "${b.category}" bạn đã mượn`
          : authorScore > 0
            ? `Cùng tác giả "${b.author}"`
            : 'Sách nổi bật sẵn sàng mượn';
      return {
        code: b.code,
        title: b.title,
        author: b.author,
        category: b.category,
        cover: b.cover,
        status: BookStatusMapper.toLabel(b.status),
        reason,
        score: catScore + authorScore + popScore,
      };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 6);
  }

  /**
   * UC-04 AF-2 & RQ-19: Online self-renewal by Reader (checks ownership, State Pattern,
   * reader active status, and no waiting reservation by another reader).
   */
  async renewMyLoan(
    readerId: string | undefined,
    loanId: string,
    extraDays?: number,
  ) {
    const id = this.assertReaderId(readerId);
    const loan = await this.prisma.loan.findUnique({
      where: { id: loanId },
      include: { reader: true, items: true },
    });
    if (!loan || loan.readerId !== id) {
      throw new NotFoundException('Không tìm thấy phiếu mượn của bạn.');
    }
    if (loan.reader.status === ReaderStatus.LOCKED) {
      throw new ForbiddenException('Thẻ của bạn đang bị khóa, không thể gia hạn.');
    }

    const now = new Date();
    if (loan.status !== LoanStatus.RETURNED && new Date(loan.dueDate) < now) {
      throw new BadRequestException(
        'Phiếu mượn đã quá hạn — vui lòng mang sách đến thư viện xử lý trực tiếp (UC-04 EF-1).',
      );
    }

    const state = this.loanStateFactory.getState(loan.status);
    state.assertCanRenew(loan.renewCount);

    const bookCodes = loan.items
      .filter((i) => !i.returnedAt)
      .map((i) => i.bookCode);
    const blockingRes = await this.prisma.reservation.findFirst({
      where: {
        bookCode: { in: bookCodes },
        status: ReservationStatus.PENDING,
        email: { not: loan.reader.email },
      },
    });
    if (blockingRes) {
      throw new BadRequestException(
        `Không thể gia hạn trực tuyến vì sách ${blockingRes.bookCode} đã có độc giả khác đặt trước.`,
      );
    }

    const days =
      extraDays && [7, 14, 15].includes(extraDays)
        ? extraDays
        : loan.reader.type === 'LECTURER'
          ? 15
          : 7;
    const newDueDate = new Date(
      new Date(loan.dueDate).getTime() + days * 86400000,
    );

    const updated = await this.prisma.loan.update({
      where: { id: loanId },
      data: {
        dueDate: newDueDate,
        renewCount: loan.renewCount + 1,
      },
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Độc giả tự gia hạn trực tuyến',
        `Phiếu ${loanId} (+${days} ngày -> ${updated.dueDate.toISOString().slice(0, 10)})`,
        loan.reader.name,
        loan.reader.email,
      ),
    );

    return {
      message: `Gia hạn thành công thêm ${days} ngày (hạn mới: ${updated.dueDate.toISOString().slice(0, 10)}).`,
      due: updated.dueDate.toISOString().slice(0, 10),
      renewCount: updated.renewCount,
    };
  }

  /**
   * UC-12: Reader self-service book reservation.
   */
  async createMyReservation(
    readerId: string | undefined,
    bookCode: string,
    notes?: string,
  ) {
    const id = this.assertReaderId(readerId);
    const [reader, book] = await Promise.all([
      this.prisma.reader.findUnique({ where: { id } }),
      this.prisma.book.findUnique({ where: { code: bookCode } }),
    ]);

    if (!reader) throw new NotFoundException('Không tìm thấy hồ sơ độc giả.');
    if (reader.status === ReaderStatus.LOCKED) {
      throw new ForbiddenException('Thẻ độc giả đang bị khóa.');
    }
    if (!book) throw new NotFoundException(`Không tìm thấy sách ${bookCode}.`);

    this.bookStateFactory.getState(book.status).assertCanReserve(book.code);

    const duplicate = await this.prisma.reservation.findFirst({
      where: {
        bookCode: book.code,
        email: { equals: reader.email, mode: 'insensitive' },
        status: { in: [ReservationStatus.PENDING, ReservationStatus.NOTIFIED] },
      },
    });
    if (duplicate) {
      throw new BadRequestException(
        `Bạn đã đặt trước cuốn ${book.code} rồi (Mã: ${duplicate.id}).`,
      );
    }

    const created = await this.prisma.reservation.create({
      data: {
        id: this.idFactory.createId('RS'),
        bookCode: book.code,
        readerId: reader.id,
        readerName: reader.name,
        email: reader.email,
        phone: reader.phone,
        notifyMethod: 'email',
        notes: notes || 'Đặt trước trực tuyến qua Cổng Độc Giả',
        status: ReservationStatus.PENDING,
      },
      include: { book: true },
    });

    await this.notificationDispatcher.dispatch(['in_app', 'email'], {
      title: `Độc giả đặt trước trực tuyến: ${book.code}`,
      message: `${reader.name} (${reader.card}) vừa đặt trước cuốn "${book.title}" (Mã: ${created.id}).`,
      type: NotificationType.INFO,
      recipientEmail: reader.email,
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Độc giả đặt trước trực tuyến',
        `Sách ${book.code} - Độc giả ${reader.name}`,
        reader.name,
        reader.email,
      ),
    );

    return {
      message: `Đặt trước cuốn "${book.title}" thành công (Mã: ${created.id}).`,
      id: created.id,
    };
  }

  async cancelMyReservation(
    readerId: string | undefined,
    reservationId: string,
  ) {
    const id = this.assertReaderId(readerId);
    const existing = await this.prisma.reservation.findUnique({
      where: { id: reservationId },
    });
    if (!existing || existing.readerId !== id) {
      throw new NotFoundException('Không tìm thấy phiếu đặt trước của bạn.');
    }
    if (existing.status === ReservationStatus.FULFILLED) {
      throw new BadRequestException('Phiếu đặt trước này đã nhận sách, không thể hủy.');
    }

    await this.prisma.reservation.update({
      where: { id: reservationId },
      data: { status: ReservationStatus.CANCELLED },
    });

    return { message: 'Đã hủy phiếu đặt trước thành công.' };
  }
}
