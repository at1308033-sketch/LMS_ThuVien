import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { FineStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import { FineStrategyFactory } from '../../core/strategies/fine-calculation.strategy';
import {
  FineStatusMapper,
  ReaderTypeMapper,
} from '../../core/mappers/enum-label.mapper';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { CalculateFineDto, CreateFineDto } from './dto/fine.dto';

@Injectable()
export class FinesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idFactory: DomainIdFactory,
    private readonly fineStrategyFactory: FineStrategyFactory,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private serialize(fine: any) {
    return {
      id: fine.id,
      loanId: fine.loanId,
      readerId: fine.readerId,
      readerName: fine.reader?.name ?? '',
      amount: fine.amount,
      reason: fine.reason,
      status: FineStatusMapper.toLabel(fine.status),
      statusEnum: fine.status,
      date: fine.issuedDate.toISOString().slice(0, 10),
      paidAt: fine.paidAt ? fine.paidAt.toISOString() : null,
    };
  }

  async findAll() {
    const fines = await this.prisma.fine.findMany({
      orderBy: [{ issuedDate: 'desc' }, { createdAt: 'desc' }],
      include: { reader: true },
    });
    return fines.map((f) => this.serialize(f));
  }

  calculatePreview(dto: CalculateFineDto) {
    const readerType = ReaderTypeMapper.fromInput(dto.readerType);
    const strategy = this.fineStrategyFactory.getStrategy(readerType);
    return strategy.calculate({
      overdueDays: dto.overdueDays,
      bookCount: dto.bookCount,
      damagedBooks: dto.damagedBooks ?? 0,
    });
  }

  async create(dto: CreateFineDto, actor?: AuthenticatedUser) {
    const reader = await this.prisma.reader.findUnique({
      where: { id: dto.readerId },
    });
    if (!reader) {
      throw new NotFoundException(`Không tìm thấy độc giả ${dto.readerId}`);
    }

    const fine = await this.prisma.fine.create({
      data: {
        id: dto.id || this.idFactory.createId('FN'),
        loanId: dto.loanId || null,
        readerId: dto.readerId,
        amount: dto.amount,
        reason: dto.reason,
        status: FineStatusMapper.fromInput(dto.status),
        issuedDate: dto.date ? new Date(dto.date) : new Date(),
      },
      include: { reader: true },
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Tạo khoản phạt',
        `Khoản phạt ${fine.id} - Độc giả: ${reader.name} (${fine.amount.toLocaleString('vi-VN')}đ)`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return this.serialize(fine);
  }

  async markPaid(id: string, actor?: AuthenticatedUser) {
    const existing = await this.prisma.fine.findUnique({
      where: { id },
      include: { reader: true },
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy khoản phạt ${id}`);
    }

    const updated = await this.prisma.fine.update({
      where: { id },
      data: {
        status: FineStatus.PAID,
        paidAt: new Date(),
      },
      include: { reader: true },
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Thu tiền phạt',
        `Đã thu khoản phạt ${id} (${updated.amount.toLocaleString('vi-VN')}đ) từ ${updated.reader.name}`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return this.serialize(updated);
  }

  async remove(id: string, actor?: AuthenticatedUser) {
    const existing = await this.prisma.fine.findUnique({
      where: { id },
      include: { reader: true },
    });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy khoản phạt ${id}`);
    }
    if (existing.status === FineStatus.PAID) {
      throw new BadRequestException(
        'Không thể xóa khoản phạt đã thu tiền để đảm bảo đối soát tài chính.',
      );
    }

    await this.prisma.fine.delete({ where: { id } });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Hủy / Miễn khoản phạt',
        `Hủy khoản phạt ${id} (${existing.amount.toLocaleString('vi-VN')}đ) của ${existing.reader.name}`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return { message: 'Đã hủy khoản phạt thành công' };
  }
}
