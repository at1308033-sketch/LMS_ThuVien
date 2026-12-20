import { Injectable } from '@nestjs/common';
import {
  BookCopyStatus,
  BorrowRequestStatus,
  BorrowTransactionStatus,
  RenewalRequestStatus,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    const [
      totalTitles,
      copyGroups,
      activeStudents,
      activeTeachers,
      pendingRequests,
      pendingRenewals,
      overdueTransactions,
      activeBorrowedTransactions,
      categories,
      overdueDetails,
      borrowItemsForTop,
    ] = await Promise.all([
      this.prisma.book.count({ where: { deletedAt: null } }),
      this.prisma.bookCopy.groupBy({
        by: ['status'],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.student.count({ where: { deletedAt: null } }),
      this.prisma.teacher.count({ where: { deletedAt: null } }),
      this.prisma.borrowRequest.count({ where: { status: BorrowRequestStatus.PENDING } }),
      this.prisma.borrowTransaction.count({
        where: { renewalRequestStatus: RenewalRequestStatus.PENDING },
      }),
      this.prisma.borrowTransaction.count({
        where: { status: BorrowTransactionStatus.OVERDUE },
      }),
      this.prisma.borrowTransaction.count({
        where: { status: BorrowTransactionStatus.BORROWED },
      }),
      this.prisma.category.findMany({
        include: { _count: { select: { books: true } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.borrowTransaction.findMany({
        where: { status: BorrowTransactionStatus.OVERDUE },
        include: {
          borrower: {
            select: {
              fullName: true,
              email: true,
              studentProfile: {
                select: {
                  studentCode: true,
                  guardianPhone: true,
                  schoolClass: { select: { name: true, educationLevel: true } },
                },
              },
              teacherProfile: { select: { teacherCode: true, department: true, phone: true } },
            },
          },
          items: {
            where: { status: { in: ['BORROWED', 'OVERDUE'] } },
            include: {
              bookCopy: {
                select: { copyCode: true, book: { select: { title: true } } },
              },
            },
          },
        },
        orderBy: { dueDate: 'asc' },
        take: 25,
      }),
      this.prisma.borrowItem.findMany({
        select: {
          bookCopy: {
            select: {
              bookId: true,
              book: { select: { title: true, category: { select: { name: true } } } },
            },
          },
        },
        take: 500,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const statusCount = new Map<string, number>();
    let totalCopies = 0;
    for (const g of copyGroups) {
      statusCount.set(g.status, g._count._all);
      totalCopies += g._count._all;
    }

    const topMap = new Map<string, { bookId: string; title: string; category: string; borrowCount: number }>();
    for (const row of borrowItemsForTop) {
      const bId = row.bookCopy.bookId;
      const existing = topMap.get(bId);
      if (existing) {
        existing.borrowCount += 1;
      } else {
        topMap.set(bId, {
          bookId: bId,
          title: row.bookCopy.book.title,
          category: row.bookCopy.book.category.name,
          borrowCount: 1,
        });
      }
    }
    const topBooks = [...topMap.values()]
      .sort((a, b) => b.borrowCount - a.borrowCount)
      .slice(0, 6);

    return {
      kpis: {
        totalTitles,
        totalCopies,
        availableCopies: statusCount.get(BookCopyStatus.AVAILABLE) ?? 0,
        reservedCopies: statusCount.get(BookCopyStatus.RESERVED) ?? 0,
        borrowedCopies: statusCount.get(BookCopyStatus.BORROWED) ?? 0,
        damagedCopies: statusCount.get(BookCopyStatus.DAMAGED) ?? 0,
        lostCopies: statusCount.get(BookCopyStatus.LOST) ?? 0,
        activeStudents,
        activeTeachers,
        pendingRequests,
        pendingRenewals,
        activeBorrowedTransactions,
        overdueTransactions,
      },
      categories: categories.map((c) => ({
        name: c.name,
        bookCount: c._count.books,
      })),
      topBooks,
      overdueList: overdueDetails.map((tx) => ({
        id: tx.id,
        transactionCode: tx.transactionCode,
        dueDate: tx.dueDate,
        borrowerName: tx.borrower.fullName,
        borrowerClass: tx.borrower.studentProfile?.schoolClass.name ?? null,
        borrowerGroup: tx.borrower.studentProfile
          ? tx.borrower.studentProfile.schoolClass.educationLevel
          : 'TEACHER',
        contactPhone:
          tx.borrower.studentProfile?.guardianPhone ??
          tx.borrower.teacherProfile?.phone ??
          null,
        titles: tx.items.map((i) => `${i.bookCopy.book.title} (${i.bookCopy.copyCode})`),
      })),
    };
  }
}
