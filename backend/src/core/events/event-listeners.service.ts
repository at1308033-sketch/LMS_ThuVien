import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainIdFactory } from '../factories/domain-id.factory';
import {
  AuditEventPayload,
  DomainEvents,
  NotificationEventPayload,
} from './domain-events';

/**
 * Observer Pattern (Concrete Subscribers):
 * Decouples cross-cutting Audit Logging & In-App Notifications from core business services (SRP).
 */
@Injectable()
export class DomainEventListeners {
  private readonly logger = new Logger(DomainEventListeners.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly idFactory: DomainIdFactory,
  ) {}

  @OnEvent(DomainEvents.AUDIT_RECORDED)
  async handleAuditEvent(payload: AuditEventPayload): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          id: this.idFactory.createId('AL'),
          action: payload.action,
          details: payload.details,
          actorName: payload.actorName || 'System',
          actorEmail: payload.actorEmail,
          userId: payload.userId,
        },
      });
    } catch (error) {
      this.logger.error(`Failed to persist audit log: ${error?.message}`);
    }
  }

  @OnEvent(DomainEvents.NOTIFICATION_CREATED)
  async handleNotificationEvent(payload: NotificationEventPayload): Promise<void> {
    try {
      await this.prisma.notification.create({
        data: {
          id: this.idFactory.createId('NT'),
          title: payload.title,
          message: payload.message,
          type: payload.type,
          isRead: false,
        },
      });
    } catch (error) {
      this.logger.error(`Failed to persist notification: ${error?.message}`);
    }
  }
}
