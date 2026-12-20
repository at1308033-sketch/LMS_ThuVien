import { Injectable, Logger } from '@nestjs/common';
import { NotificationType as PrismaNotificationType } from '@prisma/client';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationType } from '../domain/enums/library.enums';

export interface NotificationDispatchPayload {
  userId: string;
  title: string;
  message: string;
  type?: NotificationType;
  eventType?: string;
  referenceType?: string;
  referenceId?: string;
  recipientEmail?: string;
  htmlBody?: string;
}

export interface NotificationDispatchResult {
  channel: string;
  sent: boolean;
  detail?: string;
}

export interface INotificationChannelStrategy {
  readonly channelName: string;
  send(payload: NotificationDispatchPayload): Promise<NotificationDispatchResult>;
}

@Injectable()
export class InAppNotificationStrategy implements INotificationChannelStrategy {
  readonly channelName = 'in_app';

  constructor(private readonly prisma: PrismaService) {}

  async send(payload: NotificationDispatchPayload): Promise<NotificationDispatchResult> {
    await this.prisma.notification.create({
      data: {
        userId: payload.userId,
        title: payload.title,
        message: payload.message,
        type: ((payload.type as string) ?? PrismaNotificationType.INFO) as PrismaNotificationType,
        eventType: payload.eventType ?? 'SYSTEM',
        referenceType: payload.referenceType,
        referenceId: payload.referenceId,
        isRead: false,
      },
    });
    return { channel: this.channelName, sent: true };
  }
}

@Injectable()
export class EmailNotificationStrategy implements INotificationChannelStrategy {
  readonly channelName = 'email';
  private readonly logger = new Logger(EmailNotificationStrategy.name);

  async send(payload: NotificationDispatchPayload): Promise<NotificationDispatchResult> {
    if (!payload.recipientEmail) {
      return {
        channel: this.channelName,
        sent: false,
        detail: 'Missing recipient email',
      };
    }

    const host = process.env.SMTP_HOST;
    if (!host) {
      this.logger.log(
        `[DEV EMAIL PREVIEW] To: ${payload.recipientEmail} | Subject: ${payload.title} | Body: ${payload.message}`,
      );
      return {
        channel: this.channelName,
        sent: true,
        detail: 'Logged in development mode (SMTP_HOST not set)',
      };
    }

    try {
      const transporter = nodemailer.createTransport({
        host,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
          : undefined,
      });

      await transporter.sendMail({
        from: process.env.SMTP_FROM || 'Thư viện Trường THPT <no-reply@schoollib.vn>',
        to: payload.recipientEmail,
        subject: payload.title,
        text: payload.message,
        html: payload.htmlBody,
      });

      return { channel: this.channelName, sent: true };
    } catch (error: any) {
      this.logger.error(`Email dispatch failed: ${error?.message}`);
      return {
        channel: this.channelName,
        sent: false,
        detail: error?.message,
      };
    }
  }
}

@Injectable()
export class NotificationDispatcherService {
  constructor(
    private readonly inAppStrategy: InAppNotificationStrategy,
    private readonly emailStrategy: EmailNotificationStrategy,
  ) {}

  async dispatch(
    channels: Array<'in_app' | 'email'>,
    payload: NotificationDispatchPayload,
  ): Promise<NotificationDispatchResult[]> {
    const results: NotificationDispatchResult[] = [];
    for (const channel of channels) {
      if (channel === 'in_app') {
        results.push(await this.inAppStrategy.send(payload));
      } else if (channel === 'email') {
        results.push(await this.emailStrategy.send(payload));
      }
    }
    return results;
  }
}
