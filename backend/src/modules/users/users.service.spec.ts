import { BadRequestException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { UserRole } from '@prisma/client';
import { UsersService } from './users.service';

describe('UsersService (RBAC safety rules)', () => {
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
    });
    mockPrisma.user.count.mockResolvedValue(1);

    await expect(service.update(1, { role: 'librarian' })).rejects.toThrow(
      BadRequestException,
    );
  });
});
