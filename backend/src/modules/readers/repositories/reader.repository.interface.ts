import { Prisma, Reader } from '@prisma/client';
import { IRepository } from '../../../core/interfaces/repository.interface';

export const READER_REPOSITORY = Symbol('READER_REPOSITORY');

export interface IReaderRepository
  extends IRepository<
    Reader,
    string,
    Prisma.ReaderUncheckedCreateInput,
    Prisma.ReaderUncheckedUpdateInput
  > {
  findDetailById(id: string): Promise<any>;
}
