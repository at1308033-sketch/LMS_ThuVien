import { BadRequestException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { FineStatus } from '@prisma/client';
import { FinesService } from './fines.service';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import { FineStrategyFactory } from '../../core/strategies/fine-calculation.strategy';

describe('FinesService (Accounting Integrity)', () => {
  let service: FinesService;
  let mockPrisma: any;
  let mockEmitter: jest.Mocked<EventEmitter2>;

  beforeEach(() => {
    mockPrisma = {
      fine: {
        findUnique: jest.fn(),
        delete: jest.fn(),
      },
    };
    mockEmitter = { emit: jest.fn() } as any;
    service = new FinesService(
      mockPrisma,
      new DomainIdFactory(),
      new FineStrategyFactory(),
      mockEmitter,
    );
  });

  it('prevents deleting an already PAID fine', async () => {
    mockPrisma.fine.findUnique.mockResolvedValue({
      id: 'FN-1000',
      amount: 15000,
      status: FineStatus.PAID,
      reader: { name: 'Phan Anh Tuấn' },
    });

    await expect(service.remove('FN-1000')).rejects.toThrow(BadRequestException);
  });

  it('allows waiving/deleting an UNPAID fine and logs an audit event', async () => {
    mockPrisma.fine.findUnique.mockResolvedValue({
      id: 'FN-1001',
      amount: 20000,
      status: FineStatus.UNPAID,
      reader: { name: 'Nguyễn Anh Long' },
    });
    mockPrisma.fine.delete.mockResolvedValue({});

    const res = await service.remove('FN-1001');
    expect(res.message).toContain('Đã hủy');
    expect(mockPrisma.fine.delete).toHaveBeenCalledWith({
      where: { id: 'FN-1001' },
    });
    expect(mockEmitter.emit).toHaveBeenCalled();
  });
});
