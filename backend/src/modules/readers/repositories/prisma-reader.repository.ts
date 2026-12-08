import { Injectable } from '@nestjs/common';
import { Prisma, Reader } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { IReaderRepository } from './reader.repository.interface';

@Injectable()
export class PrismaReaderRepository implements IReaderRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<Reader[]> {
    return this.prisma.reader.findMany({ orderBy: { id: 'asc' } });
  }

  findById(id: string): Promise<Reader | null> {
    return this.prisma.reader.findUnique({ where: { id } });
  }

  findDetailById(id: string) {
    return this.prisma.reader.findUnique({
      where: { id },
      include: {
        loans: {
          orderBy: { loanDate: 'desc' },
          include: { items: { include: { book: true } } },
        },
        fines: {
          orderBy: { issuedDate: 'desc' },
        },
      },
    });
  }

  create(data: Prisma.ReaderUncheckedCreateInput): Promise<Reader> {
    return this.prisma.reader.create({ data });
  }

  update(id: string, data: Prisma.ReaderUncheckedUpdateInput): Promise<Reader> {
    return this.prisma.reader.update({ where: { id }, data });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.reader.delete({ where: { id } });
  }
}
