import { BadRequestException, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';

export interface SystemBackupPayload {
  version: string;
  exportedAt: string;
  exportedBy: string;
  counts: Record<string, number>;
  data: {
    suppliers: any[];
    books: any[];
    readers: any[];
    loans: any[];
    loanItems: any[];
    fines: any[];
    reservations: any[];
    notifications: any[];
    auditLogs: any[];
  };
}

@Injectable()
export class SystemBackupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async getStats() {
    const [
      users,
      suppliers,
      books,
      readers,
      loans,
      loanItems,
      fines,
      reservations,
      notifications,
      auditLogs,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.supplier.count(),
      this.prisma.book.count(),
      this.prisma.reader.count(),
      this.prisma.loan.count(),
      this.prisma.loanItem.count(),
      this.prisma.fine.count(),
      this.prisma.reservation.count(),
      this.prisma.notification.count(),
      this.prisma.auditLog.count(),
    ]);

    return {
      database: 'NeonDB (PostgreSQL)',
      region: process.env.VERCEL_REGION || 'sin1',
      timestamp: new Date().toISOString(),
      counts: {
        users,
        suppliers,
        books,
        readers,
        loans,
        loanItems,
        fines,
        reservations,
        notifications,
        auditLogs,
      },
      totalRecords:
        users +
        suppliers +
        books +
        readers +
        loans +
        loanItems +
        fines +
        reservations +
        notifications +
        auditLogs,
    };
  }

  /**
   * UC-16 / RQ-20: Export full JSON backup snapshot (excluding password hashes for security).
   */
  async createBackup(actor?: AuthenticatedUser): Promise<SystemBackupPayload> {
    const [
      suppliers,
      books,
      readers,
      loans,
      loanItems,
      fines,
      reservations,
      notifications,
      auditLogs,
    ] = await Promise.all([
      this.prisma.supplier.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.book.findMany({ orderBy: { code: 'asc' } }),
      this.prisma.reader.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.loan.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.loanItem.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.fine.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.reservation.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.notification.findMany({ orderBy: { createdAt: 'desc' } }),
      this.prisma.auditLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
    ]);

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Sao lưu dữ liệu (Backup)',
        `Xuất snapshot JSON: ${books.length} sách, ${readers.length} độc giả, ${loans.length} phiếu mượn`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return {
      version: '2.0',
      exportedAt: new Date().toISOString(),
      exportedBy: actor?.email ?? 'system',
      counts: {
        suppliers: suppliers.length,
        books: books.length,
        readers: readers.length,
        loans: loans.length,
        loanItems: loanItems.length,
        fines: fines.length,
        reservations: reservations.length,
        notifications: notifications.length,
        auditLogs: auditLogs.length,
      },
      data: {
        suppliers,
        books,
        readers,
        loans,
        loanItems,
        fines,
        reservations,
        notifications,
        auditLogs,
      },
    };
  }

  /**
   * UC-18: Restore system data from a validated JSON backup snapshot using safe upserts in FK order.
   */
  async restoreBackup(payload: any, actor?: AuthenticatedUser) {
    const data = payload?.data;
    if (!data || !Array.isArray(data.books) || !Array.isArray(data.readers)) {
      throw new BadRequestException(
        'File sao lưu không hợp lệ (thiếu cấu trúc data.books / data.readers).',
      );
    }

    const restoredCounts = {
      suppliers: 0,
      books: 0,
      readers: 0,
      loans: 0,
      fines: 0,
      reservations: 0,
    };

    await this.prisma.$transaction(async (tx) => {
      for (const s of data.suppliers || []) {
        await tx.supplier.upsert({
          where: { id: s.id },
          update: {
            name: s.name,
            contact: s.contact,
            phone: s.phone,
            email: s.email,
            bookCount: s.bookCount ?? 0,
            status: s.status,
          },
          create: {
            id: s.id,
            name: s.name,
            contact: s.contact,
            phone: s.phone,
            email: s.email,
            bookCount: s.bookCount ?? 0,
            status: s.status,
          },
        });
        restoredCounts.suppliers++;
      }

      for (const b of data.books || []) {
        await tx.book.upsert({
          where: { code: b.code },
          update: {
            cover: b.cover ?? null,
            title: b.title,
            author: b.author,
            category: b.category,
            isbn: b.isbn ?? null,
            publishYear: b.publishYear ?? null,
            description: b.description ?? null,
            status: b.status,
            supplierId: b.supplierId ?? null,
          },
          create: {
            code: b.code,
            cover: b.cover ?? null,
            title: b.title,
            author: b.author,
            category: b.category,
            isbn: b.isbn ?? null,
            publishYear: b.publishYear ?? null,
            description: b.description ?? null,
            status: b.status,
            supplierId: b.supplierId ?? null,
          },
        });
        restoredCounts.books++;
      }

      for (const r of data.readers || []) {
        await tx.reader.upsert({
          where: { id: r.id },
          update: {
            name: r.name,
            card: r.card,
            phone: r.phone,
            email: r.email,
            type: r.type,
            status: r.status,
          },
          create: {
            id: r.id,
            name: r.name,
            card: r.card,
            phone: r.phone,
            email: r.email,
            type: r.type,
            status: r.status,
          },
        });
        restoredCounts.readers++;
      }

      for (const l of data.loans || []) {
        await tx.loan.upsert({
          where: { id: l.id },
          update: {
            loanDate: new Date(l.loanDate),
            dueDate: new Date(l.dueDate),
            returnDate: l.returnDate ? new Date(l.returnDate) : null,
            renewCount: l.renewCount ?? 0,
            status: l.status,
            notes: l.notes ?? null,
          },
          create: {
            id: l.id,
            readerId: l.readerId,
            loanDate: new Date(l.loanDate),
            dueDate: new Date(l.dueDate),
            returnDate: l.returnDate ? new Date(l.returnDate) : null,
            renewCount: l.renewCount ?? 0,
            status: l.status,
            notes: l.notes ?? null,
          },
        });
        restoredCounts.loans++;
      }

      for (const item of data.loanItems || []) {
        await tx.loanItem.upsert({
          where: {
            loanId_bookCode: {
              loanId: item.loanId,
              bookCode: item.bookCode,
            },
          },
          update: {
            returnedAt: item.returnedAt ? new Date(item.returnedAt) : null,
          },
          create: {
            loanId: item.loanId,
            bookCode: item.bookCode,
            returnedAt: item.returnedAt ? new Date(item.returnedAt) : null,
          },
        });
      }

      for (const f of data.fines || []) {
        await tx.fine.upsert({
          where: { id: f.id },
          update: {
            amount: f.amount,
            reason: f.reason,
            status: f.status,
            paidAt: f.paidAt ? new Date(f.paidAt) : null,
          },
          create: {
            id: f.id,
            loanId: f.loanId ?? null,
            readerId: f.readerId,
            amount: f.amount,
            reason: f.reason,
            status: f.status,
            issuedDate: f.issuedDate ? new Date(f.issuedDate) : new Date(),
            paidAt: f.paidAt ? new Date(f.paidAt) : null,
          },
        });
        restoredCounts.fines++;
      }

      for (const res of data.reservations || []) {
        await tx.reservation.upsert({
          where: { id: res.id },
          update: {
            status: res.status,
            notes: res.notes ?? null,
          },
          create: {
            id: res.id,
            bookCode: res.bookCode,
            readerId: res.readerId ?? null,
            readerName: res.readerName,
            email: res.email,
            phone: res.phone ?? null,
            notifyMethod: res.notifyMethod ?? 'email',
            notes: res.notes ?? null,
            status: res.status,
            reservedAt: res.reservedAt ? new Date(res.reservedAt) : new Date(),
          },
        });
        restoredCounts.reservations++;
      }
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Khôi phục dữ liệu (Restore)',
        `Khôi phục từ snapshot: ${restoredCounts.books} sách, ${restoredCounts.readers} độc giả, ${restoredCounts.loans} phiếu mượn`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return {
      message: 'Khôi phục dữ liệu từ bản sao lưu thành công!',
      restoredCounts,
    };
  }
}
