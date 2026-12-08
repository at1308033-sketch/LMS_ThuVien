import { Injectable } from '@nestjs/common';
import { BookStatus, FineStatus, LoanStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async summary() {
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
      categoryGroups,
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
          dueDate: { lt: new Date() },
        },
      }),
      this.prisma.book.groupBy({
        by: ['category'],
        _count: { code: true },
        orderBy: { _count: { code: 'desc' } },
      }),
    ]);

    return {
      books,
      readers,
      loans,
      activeLoans,
      overdueLoans,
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
