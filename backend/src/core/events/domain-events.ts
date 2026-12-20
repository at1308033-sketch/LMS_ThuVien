import { NotificationType } from '../domain/enums/library.enums';

export const DomainEvents = {
  AUDIT_RECORDED: 'domain.audit.recorded',
  NOTIFICATION_CREATED: 'domain.notification.created',
} as const;

export class AuditEventPayload {
  constructor(
    public readonly action: string,
    public readonly entityType: string,
    public readonly entityId?: string | null,
    public readonly actorUserId?: string | null,
    public readonly actorEmail?: string | null,
    public readonly oldValues?: Record<string, unknown> | null,
    public readonly newValues?: Record<string, unknown> | null,
    public readonly ipAddress?: string | null,
  ) {}
}

export class NotificationEventPayload {
  constructor(
    public readonly userId: string,
    public readonly title: string,
    public readonly message: string,
    public readonly type: NotificationType = NotificationType.INFO,
    public readonly eventType = 'SYSTEM',
    public readonly referenceType?: string | null,
    public readonly referenceId?: string | null,
  ) {}
}
