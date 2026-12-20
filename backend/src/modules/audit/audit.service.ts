import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async listLogs(params: { action?: string; entityType?: string; q?: string; limit?: number }) {
    const take = Math.min(200, Math.max(10, params.limit ?? 80));
    const q = params.q?.trim();

    return this.prisma.auditLog.findMany({
      where: {
        ...(params.action ? { action: params.action } : {}),
        ...(params.entityType ? { entityType: params.entityType } : {}),
        ...(q
          ? {
              OR: [
                { action: { contains: q, mode: 'insensitive' } },
                { entityType: { contains: q, mode: 'insensitive' } },
                { actorEmail: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        actorUser: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take,
    });
  }

  async exportSnapshot() {
    const [academicYears, classes, policies, categories, booksCount, copiesCount, transactionsCount] =
      await Promise.all([
        this.prisma.academicYear.findMany(),
        this.prisma.schoolClass.findMany({ where: { deletedAt: null } }),
        this.prisma.libraryPolicy.findMany(),
        this.prisma.category.findMany(),
        this.prisma.book.count({ where: { deletedAt: null } }),
        this.prisma.bookCopy.count({ where: { deletedAt: null } }),
        this.prisma.borrowTransaction.count(),
      ]);

    return {
      exportedAt: new Date().toISOString(),
      schemaVersion: 'school-lms-v1',
      summary: { booksCount, copiesCount, transactionsCount },
      academicYears,
      classes,
      policies,
      categories,
    };
  }
}
