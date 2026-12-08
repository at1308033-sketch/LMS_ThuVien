import { Injectable } from '@nestjs/common';
import { Book, BookStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { BookStatusMapper } from '../../../core/mappers/enum-label.mapper';
import { IBookRepository } from './book.repository.interface';

/**
 * Concrete Prisma implementation of IBookRepository (Repository Pattern + DIP).
 */
@Injectable()
export class PrismaBookRepository implements IBookRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<Book[]> {
    return this.prisma.book.findMany({
      orderBy: { code: 'asc' },
      include: {
        supplier: true,
        loanItems: {
          where: { returnedAt: null },
          take: 1,
          include: { loan: { select: { dueDate: true, id: true } } },
        },
      },
    });
  }

  findById(code: string): Promise<Book | null> {
    return this.prisma.book.findUnique({
      where: { code },
      include: { supplier: true },
    });
  }

  findDetailById(code: string) {
    return this.prisma.book.findUnique({
      where: { code },
      include: {
        supplier: true,
        loanItems: {
          orderBy: { id: 'desc' },
          take: 10,
          include: {
            loan: {
              include: { reader: true },
            },
          },
        },
        reservations: {
          orderBy: { reservedAt: 'desc' },
          take: 10,
        },
      },
    });
  }

  search(query?: string, category?: string, status?: string): Promise<Book[]> {
    const where: Prisma.BookWhereInput = {};
    if (query?.trim()) {
      where.OR = [
        { title: { contains: query.trim(), mode: 'insensitive' } },
        { author: { contains: query.trim(), mode: 'insensitive' } },
        { code: { contains: query.trim(), mode: 'insensitive' } },
        { category: { contains: query.trim(), mode: 'insensitive' } },
      ];
    }
    if (category && category !== 'all' && category !== 'Tất cả') {
      where.category = category;
    }
    if (status && status !== 'all' && status !== 'Tất cả') {
      where.status = BookStatusMapper.fromInput(status);
    }

    return this.prisma.book.findMany({
      where,
      orderBy: { code: 'asc' },
      include: {
        supplier: true,
        loanItems: {
          where: { returnedAt: null },
          take: 1,
          include: { loan: { select: { dueDate: true, id: true } } },
        },
      },
    });
  }

  create(data: Prisma.BookUncheckedCreateInput): Promise<Book> {
    return this.prisma.book.create({
      data,
      include: { supplier: true },
    });
  }

  update(code: string, data: Prisma.BookUncheckedUpdateInput): Promise<Book> {
    return this.prisma.book.update({
      where: { code },
      data,
      include: { supplier: true },
    });
  }

  async delete(code: string): Promise<void> {
    await this.prisma.book.delete({ where: { code } });
  }

  async updateManyStatus(codes: string[], status: BookStatus): Promise<void> {
    await this.prisma.book.updateMany({
      where: { code: { in: codes } },
      data: { status },
    });
  }
}
