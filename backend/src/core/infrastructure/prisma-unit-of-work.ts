import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  IUnitOfWork,
  TransactionContext,
} from '../domain/ports/repository.ports';

@Injectable()
export class PrismaUnitOfWork implements IUnitOfWork {
  constructor(private readonly prisma: PrismaService) {}

  runInTransaction<T>(work: (tx: TransactionContext) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(
      async (tx: Prisma.TransactionClient) => work(tx),
      { timeout: 15000 },
    );
  }
}

export function resolvePrismaClient(
  prisma: PrismaService,
  tx?: TransactionContext,
): PrismaService | Prisma.TransactionClient {
  return (tx as Prisma.TransactionClient) ?? prisma;
}
