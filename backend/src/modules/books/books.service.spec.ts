import { ConflictException, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BookStatus } from '@prisma/client';
import { BooksService } from './books.service';
import { IBookRepository } from './repositories/book.repository.interface';

describe('BooksService (Repository Pattern + DIP + Observer Pattern)', () => {
  let service: BooksService;
  let mockRepo: jest.Mocked<IBookRepository>;
  let mockEmitter: jest.Mocked<EventEmitter2>;

  beforeEach(() => {
    mockRepo = {
      findAll: jest.fn(),
      findById: jest.fn(),
      findDetailById: jest.fn(),
      search: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      updateManyStatus: jest.fn(),
    };
    mockEmitter = {
      emit: jest.fn(),
    } as any;

    service = new BooksService(mockRepo, mockEmitter);
  });

  it('creates a book via IBookRepository and emits an audit event', async () => {
    mockRepo.findById.mockResolvedValue(null);
    mockRepo.create.mockResolvedValue({
      code: 'BK-9999',
      cover: null,
      title: 'Clean Architecture',
      author: 'Robert C. Martin',
      category: 'Kỹ thuật',
      isbn: null,
      publishYear: 2024,
      description: null,
      status: BookStatus.AVAILABLE,
      supplierId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const created = await service.create({
      code: 'BK-9999',
      title: 'Clean Architecture',
      author: 'Robert C. Martin',
      category: 'Kỹ thuật',
    });

    expect(created.code).toBe('BK-9999');
    expect(created.status).toBe('Sẵn sàng');
    expect(mockRepo.create).toHaveBeenCalledTimes(1);
    expect(mockEmitter.emit).toHaveBeenCalledWith(
      'domain.audit.recorded',
      expect.objectContaining({ action: 'Thêm sách mới' }),
    );
  });

  it('throws ConflictException when book code already exists', async () => {
    mockRepo.findById.mockResolvedValue({ code: 'BK-1459' } as any);

    await expect(
      service.create({
        code: 'BK-1459',
        title: 'Duplicate',
        author: 'Test',
        category: 'Kỹ thuật',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('throws NotFoundException when fetching a non-existent book', async () => {
    mockRepo.findDetailById.mockResolvedValue(null);
    await expect(service.findOne('BK-0000')).rejects.toThrow(NotFoundException);
  });
});
