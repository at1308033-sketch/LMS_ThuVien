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
import { BorrowingPolicyFactory } from '../../core/strategies/borrowing-policy.strategy';
import { NotificationDispatcherService } from '../../core/strategies/notification-channel.strategy';
import {
  BookStatusMapper,
  ReservationStatusMapper,
} from '../../core/mappers/enum-label.mapper';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import {
  CreateReservationDto,
  UpdateReservationStatusDto,
} from './dto/reservation.dto';

@Injectable()
export class ReservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idFactory: DomainIdFactory,
    private readonly bookStateFactory: BookStateFactory,
    private readonly borrowingPolicyFactory: BorrowingPolicyFactory,
    private readonly notificationDispatcher: NotificationDispatcherService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private serialize(r: any) {
    return {
      id: r.id,
      bookCode: r.bookCode,
      bookTitle: r.book?.title ?? r.bookCode,
      bookStatus: r.book ? BookStatusMapper.toLabel(r.book.status) : undefined,
      readerId: r.readerId,
      readerName: r.readerName,
      email: r.email,
      phone: r.phone,
      notifyMethod: r.notifyMethod,
      notes: r.notes,
      status: ReservationStatusMapper.toLabel(r.status),
      statusEnum: r.status,
      date: r.reservedAt.toISOString(),
    };
  }

  async findAll() {
    const items = await this.prisma.reservation.findMany({
      orderBy: { reservedAt: 'desc' },
      include: { book: true },
    });
    return items.map((r) => this.serialize(r));
  }

  async create(dto: CreateReservationDto, actor?: AuthenticatedUser) {
    const book = await this.prisma.book.findUnique({
      where: { code: dto.bookCode },
    });
    if (!book) {
      throw new NotFoundException(`Không tìm thấy sách ${dto.bookCode}`);
    }

    // State Pattern: Verify book allows reservations (blocks Maintenance books)
    const bookState = this.bookStateFactory.getState(book.status);
    bookState.assertCanReserve(book.code);

    // Prevent duplicate active reservations for the same book & email
    const duplicate = await this.prisma.reservation.findFirst({
      where: {
        bookCode: book.code,
        email: { equals: dto.email, mode: 'insensitive' },
        status: { in: [ReservationStatus.PENDING, ReservationStatus.NOTIFIED] },
      },
    });
    if (duplicate) {
      throw new BadRequestException(
        `Email ${dto.email} đã có phiếu đặt trước đang mở (${duplicate.id}) cho cuốn sách ${book.code}.`,
      );
    }

    const reservation = await this.prisma.reservation.create({
      data: {
        id: this.idFactory.createId('RS'),
        bookCode: book.code,
        readerId: dto.readerId || null,
        readerName: dto.readerName,
        email: dto.email,
        phone: dto.phone || null,
        notifyMethod: dto.notifyMethod || 'email',
        notes: dto.notes || null,
        status: ReservationStatus.PENDING,
      },
      include: { book: true },
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Đặt trước sách',
        `Sách: ${book.code} (${book.title}), Người đặt: ${reservation.readerName}`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    // Strategy Pattern: Multi-channel notification dispatch
    const channels: Array<'in_app' | 'email'> = ['in_app'];
    if (!dto.notifyMethod || dto.notifyMethod === 'email') {
      channels.push('email');
    }

    const dispatchResults = await this.notificationDispatcher.dispatch(channels, {
      title: `Xác nhận đặt trước sách ${book.code}`,
      message: `Độc giả ${reservation.readerName} đã đặt trước cuốn "${book.title}" (Mã đặt: ${reservation.id}).`,
      type: NotificationType.SUCCESS,
      recipientEmail: reservation.email,
    });

    const emailResult = dispatchResults.find((r) => r.channel === 'email');

    return {
      message: 'Đặt trước sách thành công',
      reservation: this.serialize(reservation),
      email_sent: emailResult?.sent ?? false,
      dispatchResults,
    };
  }

  async updateStatus(
    id: string,
    dto: UpdateReservationStatusDto,
    actor?: AuthenticatedUser,
  ) {
    const existing = await this.prisma.reservation.findUnique({
      where: { id },
      include: { book: true },
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy phiếu đặt trước ${id}`);
    }

    const nextStatus = ReservationStatusMapper.fromInput(dto.status);
    const updated = await this.prisma.reservation.update({
      where: { id },
      data: { status: nextStatus },
      include: { book: true },
    });

    if (nextStatus === ReservationStatus.NOTIFIED) {
      const channels: Array<'in_app' | 'email'> = ['in_app'];
      if (!existing.notifyMethod || existing.notifyMethod === 'email') {
        channels.push('email');
      }
      await this.notificationDispatcher.dispatch(channels, {
        title: `Sách đặt trước ${existing.bookCode} đã sẵn sàng nhận`,
        message: `Xin mời ${existing.readerName} đến quầy thư viện nhận sách "${existing.book.title}" (Mã đặt: ${id}).`,
        type: NotificationType.INFO,
        recipientEmail: existing.email,
      });
    }

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Cập nhật đặt trước',
        `Phiếu đặt ${id} -> ${ReservationStatusMapper.toLabel(updated.status)}`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return this.serialize(updated);
  }

  /**
   * Business workflow: Convert a reservation directly into an active Loan when reader arrives.
   */
  async fulfillToLoan(id: string, actor?: AuthenticatedUser) {
    const reservation = await this.prisma.reservation.findUnique({
      where: { id },
      include: { book: true },
    });
    if (!reservation) {
      throw new NotFoundException(`Không tìm thấy phiếu đặt trước ${id}`);
    }
    if (
      reservation.status === ReservationStatus.FULFILLED ||
      reservation.status === ReservationStatus.CANCELLED
    ) {
      throw new BadRequestException(
        'Phiếu đặt trước này đã hoàn tất hoặc đã hủy, không thể lập phiếu mượn.',
      );
    }

    // State Pattern: ensure book is AVAILABLE right now
    const bookState = this.bookStateFactory.getState(reservation.book.status);
    bookState.assertCanBorrow(reservation.bookCode);

    // Resolve Reader by readerId or email
    const reader = reservation.readerId
      ? await this.prisma.reader.findUnique({
          where: { id: reservation.readerId },
          include: {
            loans: {
              where: { status: { not: LoanStatus.RETURNED } },
              include: { items: true },
            },
            fines: { where: { status: FineStatus.UNPAID } },
          },
        })
      : await this.prisma.reader.findUnique({
          where: { email: reservation.email },
          include: {
            loans: {
              where: { status: { not: LoanStatus.RETURNED } },
              include: { items: true },
            },
            fines: { where: { status: FineStatus.UNPAID } },
          },
        });

    if (!reader) {
      throw new BadRequestException(
        `Chưa tìm thấy hồ sơ độc giả khớp với email "${reservation.email}". Vui lòng tạo thẻ độc giả trước.`,
      );
    }
    if (reader.status === ReaderStatus.LOCKED) {
      throw new BadRequestException(
        `Thẻ độc giả ${reader.name} đang bị khóa, không thể chuyển sang phiếu mượn.`,
      );
    }
    const unpaidTotal = reader.fines.reduce((sum, f) => sum + f.amount, 0);
    if (unpaidTotal > 0) {
      throw new BadRequestException(
        `Độc giả ${reader.name} còn nợ ${unpaidTotal.toLocaleString('vi-VN')}đ tiền phạt chưa thanh toán.`,
      );
    }

    const policy = this.borrowingPolicyFactory.getPolicy(reader.type);
    const currentCount = reader.loans.reduce((sum, l) => sum + l.items.length, 0);
    if (currentCount + 1 > policy.maxConcurrentBooks) {
      throw new BadRequestException(
        `Độc giả nhóm "${policy.label}" đã đạt giới hạn mượn tối đa (${policy.maxConcurrentBooks} cuốn).`,
      );
    }

    const now = new Date();
    const dueDate = new Date(now.getTime() + policy.defaultLoanDays * 86400000);
    const loanId = this.idFactory.createId('LN');

    const result = await this.prisma.$transaction(async (tx) => {
      const loan = await tx.loan.create({
        data: {
          id: loanId,
          readerId: reader.id,
          createdById: actor?.id ?? null,
          loanDate: now,
          dueDate,
          status: LoanStatus.BORROWED,
          notes: `Chuyển từ phiếu đặt trước ${reservation.id}`,
          items: { create: [{ bookCode: reservation.bookCode }] },
        },
      });

      await tx.book.update({
        where: { code: reservation.bookCode },
        data: { status: BookStatus.BORROWED },
      });

      const updatedReservation = await tx.reservation.update({
        where: { id },
        data: {
          status: ReservationStatus.FULFILLED,
          readerId: reader.id,
        },
        include: { book: true },
      });

      return { loan, updatedReservation };
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Nhận sách đặt trước',
        `Phiếu đặt ${id} -> Phiếu mượn ${result.loan.id} (Độc giả: ${reader.name}, Sách: ${reservation.bookCode})`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return {
      message: `Đã chuyển phiếu đặt ${id} thành phiếu mượn ${result.loan.id}`,
      loanId: result.loan.id,
      reservation: this.serialize(result.updatedReservation),
    };
  }

  async remove(id: string, actor?: AuthenticatedUser) {
    const existing = await this.prisma.reservation.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy phiếu đặt trước ${id}`);
    }
    await this.prisma.reservation.delete({ where: { id } });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Xóa phiếu đặt trước',
        `Phiếu đặt ${id} - Sách ${existing.bookCode}`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );
    return { message: 'Đã xóa phiếu đặt trước' };
  }
}
