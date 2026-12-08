import { Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import {
  BookStatusMapper,
  SupplierStatusMapper,
} from '../../core/mappers/enum-label.mapper';
import {
  AuditEventPayload,
  DomainEvents,
} from '../../core/events/domain-events';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { CreateSupplierDto, UpdateSupplierDto } from './dto/supplier.dto';

@Injectable()
export class SuppliersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly idFactory: DomainIdFactory,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private serialize(s: any) {
    return {
      id: s.id,
      name: s.name,
      contact: s.contact,
      phone: s.phone,
      email: s.email,
      books: s.bookCount,
      linkedBookCount: s._count?.books ?? s.books?.length ?? 0,
      status: SupplierStatusMapper.toLabel(s.status),
      statusEnum: s.status,
      createdAt: s.createdAt,
    };
  }

  async findAll() {
    const items = await this.prisma.supplier.findMany({
      orderBy: { id: 'asc' },
      include: { _count: { select: { books: true } } },
    });
    return items.map((s) => this.serialize(s));
  }

  async findOne(id: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id },
      include: { books: { orderBy: { code: 'asc' } } },
    });
    if (!supplier) {
      throw new NotFoundException(`Không tìm thấy nhà cung cấp ${id}`);
    }
    return {
      ...this.serialize(supplier),
      suppliedBooks: supplier.books.map((b) => ({
        code: b.code,
        title: b.title,
        author: b.author,
        category: b.category,
        status: BookStatusMapper.toLabel(b.status),
      })),
    };
  }

  async create(dto: CreateSupplierDto, actor?: AuthenticatedUser) {
    const supplier = await this.prisma.supplier.create({
      data: {
        id: dto.id || this.idFactory.createId('SUP'),
        name: dto.name,
        contact: dto.contact,
        phone: dto.phone,
        email: dto.email,
        bookCount: dto.books ?? 0,
        status: SupplierStatusMapper.fromInput(dto.status),
      },
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Thêm nhà cung cấp',
        `${supplier.id} - ${supplier.name}`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return this.serialize(supplier);
  }

  async update(id: string, dto: UpdateSupplierDto, actor?: AuthenticatedUser) {
    const existing = await this.prisma.supplier.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy nhà cung cấp ${id}`);
    }

    const updated = await this.prisma.supplier.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.contact !== undefined && { contact: dto.contact }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.email !== undefined && { email: dto.email }),
        ...(dto.books !== undefined && { bookCount: dto.books }),
        ...(dto.status !== undefined && {
          status: SupplierStatusMapper.fromInput(dto.status),
        }),
      },
    });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Cập nhật nhà cung cấp',
        `${updated.id} - ${updated.name}`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return this.serialize(updated);
  }

  async remove(id: string, actor?: AuthenticatedUser) {
    const existing = await this.prisma.supplier.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Không tìm thấy nhà cung cấp ${id}`);
    }
    await this.prisma.supplier.delete({ where: { id } });

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'Xóa nhà cung cấp',
        `${id} - ${existing.name}`,
        actor?.name ?? 'System',
        actor?.email,
        actor?.id,
      ),
    );

    return { message: 'Đã xóa nhà cung cấp thành công' };
  }
}
