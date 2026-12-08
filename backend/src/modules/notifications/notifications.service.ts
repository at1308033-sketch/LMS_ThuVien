import { Injectable, NotFoundException } from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import { NotificationTypeMapper } from '../../core/mappers/enum-label.mapper';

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

  async remove(id: string) {
    const existing = await this.prisma.notification.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy thông báo ${id}`);
    }
    await this.prisma.notification.delete({ where: { id } });
    return { message: 'Đã xóa thông báo' };
  }
}
