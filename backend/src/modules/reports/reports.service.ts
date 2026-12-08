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

  async summary() {
    const now = new Date();
    const [
      books,
      readers,
      loans,
      finesAgg,
      unpaidFinesAgg,
      availableBooks,
      borrowedBooks,
      maintenanceBooks,
      activeLoans,
      overdueLoans,
      pendingReservations,
      categoryGroups,
      topBookItems,
      topReaderLoans,
      overdueLoanRows,
    ] = await Promise.all([
      this.prisma.book.count(),
      this.prisma.reader.count(),
      this.prisma.loan.count(),
      this.prisma.fine.aggregate({ _sum: { amount: true } }),
      this.prisma.fine.aggregate({
        where: { status: FineStatus.UNPAID },
        _sum: { amount: true },
      }),
      this.prisma.book.count({ where: { status: BookStatus.AVAILABLE } }),
      this.prisma.book.count({ where: { status: BookStatus.BORROWED } }),
      this.prisma.book.count({ where: { status: BookStatus.MAINTENANCE } }),
      this.prisma.loan.count({ where: { status: { not: LoanStatus.RETURNED } } }),
      this.prisma.loan.count({
        where: {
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
        by: ['bookCode'],
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),
      this.prisma.loan.groupBy({
        by: ['readerId'],
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 5,
      }),
      this.prisma.loan.findMany({
        where: {
          status: { not: LoanStatus.RETURNED },
          dueDate: { lt: now },
        },
        orderBy: { dueDate: 'asc' },
        include: { reader: true, items: true },
        take: 10,
      }),
    ]);

    const topBookCodes = topBookItems.map((b) => b.bookCode);
    const topBookDetails = topBookCodes.length
      ? await this.prisma.book.findMany({
          where: { code: { in: topBookCodes } },
          select: { code: true, title: true, author: true },
        })
      : [];
    const bookMap = new Map(topBookDetails.map((b) => [b.code, b]));

    const topReaderIds = topReaderLoans.map((r) => r.readerId);
    const topReaderDetails = topReaderIds.length
      ? await this.prisma.reader.findMany({
          where: { id: { in: topReaderIds } },
          select: { id: true, name: true, card: true },
        })
      : [];
    const readerMap = new Map(topReaderDetails.map((r) => [r.id, r]));

    return {
      books,
      readers,
      loans,
      activeLoans,
      overdueLoans,
      pendingReservations,
      fines: finesAgg._sum.amount ?? 0,
      unpaidFines: unpaidFinesAgg._sum.amount ?? 0,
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
    const months: string[] = [];
    const values: number[] = [];

    const allLoans = await this.prisma.loan.findMany({
      select: { loanDate: true },
    });

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      months.push(`T${m + 1}/${String(y).slice(-2)}`);

      const count = allLoans.filter((loan) => {
        const ld = new Date(loan.loanDate);
        return ld.getFullYear() === y && ld.getMonth() === m;
      }).length;

      values.push(count);
    }

    return { months, values };
  }
}
