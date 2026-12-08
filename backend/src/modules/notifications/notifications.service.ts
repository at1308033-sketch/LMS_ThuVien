import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { LoanStatus, NotificationType } from '@prisma/client';
import { IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import { NotificationDispatcherService } from '../../core/strategies/notification-channel.strategy';
import { NotificationTypeMapper } from '../../core/mappers/enum-label.mapper';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';

export class CreateNotificationDto {
  @IsString()
  title: string;

  @IsString()
  message: string;

  @IsOptional()
  @IsString()
  type?: string;
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idFactory: DomainIdFactory,
    private readonly notificationDispatcher: NotificationDispatcherService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private serialize(n: any) {
    return {
      id: n.id,
      title: n.title,
      message: n.message,
      type: NotificationTypeMapper.toLower(n.type),
      isRead: n.isRead,
      date: n.createdAt.toISOString(),
    };
  }

  async findAll() {
    const items = await this.prisma.notification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return items.map((n) => this.serialize(n));
  }

  async create(dto: CreateNotificationDto) {
    const item = await this.prisma.notification.create({
      data: {
        id: this.idFactory.createId('NT'),
        title: dto.title,
        message: dto.message,
        type: NotificationTypeMapper.fromInput(dto.type),
        isRead: false,
      },
    });
    return this.serialize(item);
  }

  async markRead(id: string) {
    const existing = await this.prisma.notification.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy thông báo ${id}`);
    }
    const updated = await this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
    return this.serialize(updated);
  }

  async markAllRead() {
    await this.prisma.notification.updateMany({
      where: { isRead: false },
      data: { isRead: true },
    });
    return { message: 'Đã đánh dấu tất cả thông báo là đã đọc' };
  }

  /**
   * RQ-09: Scan active loans due within 3 days (or already overdue) and dispatch reminders.
   */
  async sendDueReminders(actor?: AuthenticatedUser) {
    const now = new Date();
    const inThreeDays = new Date(now.getTime() + 3 * 86400000);

    const upcomingLoans = await this.prisma.loan.findMany({
      where: {
        status: { not: LoanStatus.RETURNED },
        dueDate: { lte: inThreeDays },
      },
      include: {
        reader: true,
        items: { include: { book: true } },
      },
      orderBy: { dueDate: 'asc' },
    });

    for (const loan of upcomingLoans) {
      const dueStr = loan.dueDate.toISOString().slice(0, 10);
      const isOverdue = loan.dueDate < now;
      const titles = loan.items.map((i) => i.book?.title ?? i.bookCode).join(', ');
      await this.notificationDispatcher.dispatch(['in_app', 'email'], {
        title: isOverdue
          ? `Nhắc nhở quá hạn: Phiếu ${loan.id}`
          : `Nhắc hạn trả sách (trong 3 ngày): Phiếu ${loan.id}`,
        message: `Độc giả ${loan.reader.name} (${loan.reader.email}) có phiếu mượn ${loan.id} (${titles}) ${isOverdue ? 'đã quá hạn từ' : 'đến hạn vào'} ${dueStr}.`,
        type: isOverdue ? NotificationType.WARNING : NotificationType.INFO,
        recipientEmail: loan.reader.email,
      });
    }

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Gửi nhắc hạn trả sách',
        `Đã quét và gửi nhắc nhở cho ${upcomingLoans.length} phiếu mượn sắp/đã đến hạn`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return {
      remindedCount: upcomingLoans.length,
      message:
        upcomingLoans.length > 0
          ? `Đã gửi thông báo nhắc hạn cho ${upcomingLoans.length} phiếu mượn.`
          : 'Hiện không có phiếu mượn nào sắp đến hạn trong 3 ngày tới.',
    };
  }

  async remove(id: string) {
    const existing = await this.prisma.notification.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy thông báo ${id}`);
    }
    await this.prisma.notification.delete({ where: { id } });
    return { message: 'Đã xóa thông báo' };
  }
}
