import { BadRequestException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ReaderStatus, UserRole } from '@prisma/client';
import { UsersService } from './users.service';

describe('UsersService (RBAC & Unified User Management)', () => {
  let service: UsersService;
  let mockPrisma: any;
  let mockEmitter: jest.Mocked<EventEmitter2>;

  beforeEach(() => {
    mockPrisma = {
      user: {
        findUnique: jest.fn(),
        count: jest.fn(),
        delete: jest.fn(),
        update: jest.fn(),
      },
      reader: {
        update: jest.fn(),
      },
      $transaction: jest.fn(async (cb: any) => cb(mockPrisma)),
    };
    mockEmitter = { emit: jest.fn() } as any;
    service = new UsersService(mockPrisma, mockEmitter);
  });

  it('blocks an admin from deleting their own account', async () => {
    await expect(
      service.remove(1, {
        id: 1,
        email: 'admin@library.vn',
        name: 'Admin',
        role: 'admin',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks deleting the last remaining ADMIN account', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 2,
      name: 'Only Admin',
      email: 'only@library.vn',
      role: UserRole.ADMIN,
    });
    mockPrisma.user.count.mockResolvedValue(1);

    await expect(
      service.remove(2, {
        id: 99,
        email: 'other@library.vn',
        name: 'Other',
        role: 'admin',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks demoting the last remaining ADMIN to LIBRARIAN', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 1,
      name: 'Admin',
      email: 'admin@library.vn',
      role: UserRole.ADMIN,
      isActive: true,
    });
    mockPrisma.user.count.mockResolvedValue(1);

    await expect(service.update(1, { role: 'librarian' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('blocks locking self and syncs Reader status when locking a student user', async () => {
    await expect(
      service.toggleStatus(1, {
        id: 1,
        email: 'admin@library.vn',
        name: 'Admin',
        role: 'admin',
      }),
    ).rejects.toThrow(BadRequestException);

    mockPrisma.user.findUnique.mockResolvedValue({
      id: 5,
      name: 'Sinh viên A',
      email: 'sva@hcmute.edu.vn',
      role: UserRole.STUDENT,
      isActive: true,
      readerId: 'RD-5431',
      reader: { id: 'RD-5431', card: 'LIB-2026-346' },
    });
    mockPrisma.user.update.mockResolvedValue({
      id: 5,
      name: 'Sinh viên A',
      email: 'sva@hcmute.edu.vn',
      role: UserRole.STUDENT,
      isActive: false,
      readerId: 'RD-5431',
      reader: { id: 'RD-5431', card: 'LIB-2026-346', studentCode: '22110346' },
      _count: { createdLoans: 0 },
    });

    const locked = await service.toggleStatus(5, {
      id: 1,
      email: 'admin@library.vn',
      name: 'Admin',
      role: 'admin',
    });

    expect(locked.isActive).toBe(false);
    expect(mockPrisma.reader.update).toHaveBeenCalledWith({
      where: { id: 'RD-5431' },
      data: { status: ReaderStatus.LOCKED },
    });
  });
});
