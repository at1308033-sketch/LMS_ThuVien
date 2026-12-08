import { NotificationType } from '@prisma/client';

/**
 * Observer Pattern: Domain event names & typed payloads.
 */
export const DomainEvents = {
  AUDIT_RECORDED: 'domain.audit.recorded',
  NOTIFICATION_CREATED: 'domain.notification.created',
} as const;

export class AuditEventPayload {
  constructor(
    public readonly action: string,
    public readonly details: string,
    public readonly actorName: string = 'System',
    public readonly actorEmail?: string,
    public readonly userId?: number,
  ) {}
}

export class NotificationEventPayload {
  constructor(
    public readonly title: string,
    public readonly message: string,
    public readonly type: NotificationType = NotificationType.INFO,
  ) {}
}
