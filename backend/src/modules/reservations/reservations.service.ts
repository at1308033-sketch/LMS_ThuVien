import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { NotificationType, ReservationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import { BookStateFactory } from '../../core/states/book.state';
import { NotificationDispatcherService } from '../../core/strategies/notification-channel.strategy';
import { ReservationStatusMapper } from '../../core/mappers/enum-label.mapper';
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
    private readonly notificationDispatcher: NotificationDispatcherService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private serialize(r: any) {
    return {
      id: r.id,
      bookCode: r.bookCode,
      bookTitle: r.book?.title ?? r.bookCode,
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
    const existing = await this.prisma.reservation.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy phiếu đặt trước ${id}`);
    }

    const updated = await this.prisma.reservation.update({
      where: { id },
      data: { status: ReservationStatusMapper.fromInput(dto.status) },
      include: { book: true },
    });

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
}
