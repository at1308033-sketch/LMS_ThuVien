import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AuditEventPayload,
  DomainEvents,
  NotificationEventPayload,
} from './domain-events';

@Injectable()
export class DomainEventListeners {
  private readonly logger = new Logger(DomainEventListeners.name);

  constructor(private readonly prisma: PrismaService) {}

  @OnEvent(DomainEvents.AUDIT_RECORDED)
  async handleAuditEvent(payload: AuditEventPayload): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorUserId: payload.actorUserId ?? undefined,
          actorEmail: payload.actorEmail ?? undefined,
          action: payload.action,
          entityType: payload.entityType || 'SYSTEM',
          entityId: payload.entityId ?? undefined,
          oldValues: (payload.oldValues as Prisma.InputJsonValue) ?? undefined,
          newValues: (payload.newValues as Prisma.InputJsonValue) ?? undefined,
          ipAddress: payload.ipAddress ?? undefined,
        },
      });
    } catch (error: any) {
      this.logger.error(`Failed to persist audit log: ${error?.message}`);
    }
  }

  @OnEvent(DomainEvents.NOTIFICATION_CREATED)
  async handleNotificationEvent(payload: NotificationEventPayload): Promise<void> {
    try {
      if (!payload.userId) return;
      await this.prisma.notification.create({
        data: {
          userId: payload.userId,
          type: (payload.type as NotificationType) ?? NotificationType.INFO,
          eventType: payload.eventType || 'SYSTEM',
          title: payload.title,
          message: payload.message,
          referenceType: payload.referenceType ?? undefined,
          referenceId: payload.referenceId ?? undefined,
          isRead: false,
        },
      });
    } catch (error: any) {
      this.logger.error(`Failed to persist notification: ${error?.message}`);
    }
  }
}
