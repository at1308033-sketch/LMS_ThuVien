import { Book, Prisma } from '@prisma/client';
import { IRepository } from '../../../core/interfaces/repository.interface';

export const BOOK_REPOSITORY = Symbol('BOOK_REPOSITORY');

export interface IBookRepository
  extends IRepository<
    Book,
    string,
    Prisma.BookUncheckedCreateInput,
    Prisma.BookUncheckedUpdateInput
  > {
  search(query?: string, category?: string, status?: string): Promise<Book[]>;
  findDetailById(code: string): Promise<any>;
  updateManyStatus(codes: string[], status: Book['status']): Promise<void>;
}
