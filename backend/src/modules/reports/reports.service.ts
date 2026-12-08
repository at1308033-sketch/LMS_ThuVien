import { Injectable } from '@nestjs/common';
import {
  BookStatus,
  FineStatus,
  LoanStatus,
  ReservationStatus,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(filters?: { from?: string; to?: string; category?: string }) {
    const now = new Date();
    const bookWhere: any = {};
    if (filters?.category && filters.category !== 'Tất cả') {
      bookWhere.category = filters.category;
    }

    const loanDateFilter: any = {};
    if (filters?.from) loanDateFilter.gte = new Date(filters.from);
    if (filters?.to) {
      const end = new Date(filters.to);
      end.setHours(23, 59, 59, 999);
      loanDateFilter.lte = end;
    }
    const loanWhere: any = Object.keys(loanDateFilter).length
      ? { loanDate: loanDateFilter }
      : {};
    const fineWhere: any = Object.keys(loanDateFilter).length
      ? { issuedDate: loanDateFilter }
      : {};

    const [
      readers,
      loans,
      bookStatusGroups,
      fineStatusGroups,
      activeLoans,
      overdueLoans,
      pendingReservations,
      categoryGroups,
      topBookItems,
      topReaderLoans,
      overdueLoanRows,
    ] = await Promise.all([
      this.prisma.reader.count(),
      this.prisma.loan.count({ where: loanWhere }),
      this.prisma.book.groupBy({
        where: bookWhere,
        by: ['status'],
        _count: { code: true },
      }),
      this.prisma.fine.groupBy({
        where: fineWhere,
        by: ['status'],
        _sum: { amount: true },
      }),
      this.prisma.loan.count({
        where: { ...loanWhere, status: { not: LoanStatus.RETURNED } },
      }),
      this.prisma.loan.count({
        where: {
          ...loanWhere,
          status: { not: LoanStatus.RETURNED },
          dueDate: { lt: now },
        },
      }),
      this.prisma.reservation.count({
        where: {
          status: { in: [ReservationStatus.PENDING, ReservationStatus.NOTIFIED] },
        },
      }),
      this.prisma.book.groupBy({
        by: ['category'],
        _count: { code: true },
        orderBy: { _count: { code: 'desc' } },
      }),
      this.prisma.loanItem.groupBy({
        where: Object.keys(loanWhere).length ? { loan: loanWhere } : undefined,
        by: ['bookCode'],
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),
      this.prisma.loan.groupBy({
        where: loanWhere,
        by: ['readerId'],
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),
      this.prisma.loan.findMany({
        where: {
          ...loanWhere,
          status: { not: LoanStatus.RETURNED },
          dueDate: { lt: now },
        },
        orderBy: { dueDate: 'asc' },
        include: { reader: true, items: true },
        take: 10,
      }),
    ]);

    const statusCount = (st: BookStatus) =>
      bookStatusGroups.find((g) => g.status === st)?._count.code ?? 0;
    const availableBooks = statusCount(BookStatus.AVAILABLE);
    const borrowedBooks = statusCount(BookStatus.BORROWED);
    const maintenanceBooks = statusCount(BookStatus.MAINTENANCE);
    const books = availableBooks + borrowedBooks + maintenanceBooks;

    const unpaidFines =
      fineStatusGroups.find((g) => g.status === FineStatus.UNPAID)?._sum
        .amount ?? 0;
    const paidFines =
      fineStatusGroups.find((g) => g.status === FineStatus.PAID)?._sum.amount ??
      0;

    const topBookCodes = topBookItems.map((b) => b.bookCode);
    const topReaderIds = topReaderLoans.map((r) => r.readerId);

    const [topBookDetails, topReaderDetails] = await Promise.all([
      topBookCodes.length
        ? this.prisma.book.findMany({
            where: { code: { in: topBookCodes } },
            select: { code: true, title: true, author: true },
          })
        : Promise.resolve(
            [] as Array<{ code: string; title: string; author: string }>,
          ),
      topReaderIds.length
        ? this.prisma.reader.findMany({
            where: { id: { in: topReaderIds } },
            select: { id: true, name: true, card: true },
          })
        : Promise.resolve(
            [] as Array<{ id: string; name: string; card: string }>,
          ),
    ]);

    const bookMap = new Map(
      topBookDetails.map((b) => [b.code, b] as const),
    );
    const readerMap = new Map(
      topReaderDetails.map((r) => [r.id, r] as const),
    );

    return {
      books,
      readers,
      loans,
      activeLoans,
      overdueLoans,
      pendingReservations,
      fines: unpaidFines + paidFines,
      unpaidFines,
      bookStatus: {
        available: availableBooks,
        borrowed: borrowedBooks,
        maintenance: maintenanceBooks,
      },
      categories: categoryGroups.map((g) => ({
        name: g.category,
        count: g._count.code,
      })),
      topBooks: topBookItems.map((item) => {
        const b = bookMap.get(item.bookCode);
        return {
          code: item.bookCode,
          title: b?.title ?? item.bookCode,
          author: b?.author ?? '',
          borrowCount: item._count.id,
        };
      }),
      topReaders: topReaderLoans.map((item) => {
        const r = readerMap.get(item.readerId);
        return {
          id: item.readerId,
          name: r?.name ?? item.readerId,
          card: r?.card ?? '',
          loanCount: item._count.id,
        };
      }),
      overdueList: overdueLoanRows.map((l) => ({
        id: l.id,
        readerId: l.readerId,
        readerName: l.reader?.name ?? '',
        due: l.dueDate.toISOString().slice(0, 10),
        overdueDays: Math.max(
          1,
          Math.floor((now.getTime() - new Date(l.dueDate).getTime()) / 86400000),
        ),
        bookCount: l.items.length,
      })),
    };
  }

  async monthlyLoans() {
    const now = new Date();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const months: string[] = [];
    const values: number[] = [];

    const recentLoans = await this.prisma.loan.findMany({
      where: { loanDate: { gte: sixMonthsAgo } },
      select: { loanDate: true },
    });

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      months.push(`T${m + 1}/${String(y).slice(-2)}`);

      const count = recentLoans.filter((loan) => {
        const ld = new Date(loan.loanDate);
        return ld.getFullYear() === y && ld.getMonth() === m;
      }).length;

      values.push(count);
    }

    return { months, values };
  }
}
