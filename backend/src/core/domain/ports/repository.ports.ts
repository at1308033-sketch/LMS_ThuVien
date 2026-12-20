import { AcademicYearEntity, IBorrowerProfile } from '../entities/academic.entity';
import {
  BorrowRequestEntity,
  BorrowTransactionEntity,
} from '../entities/borrowing.entity';
import { BookCopyEntity, BookEntity } from '../entities/catalog.entity';
import { LibraryPolicyEntity } from '../entities/library-policy.entity';
import { UserEntity } from '../entities/user.entity';
import { BorrowerPolicyGroup } from '../enums/library.enums';

/**
 * Opaque transaction handle passed into repositories during UnitOfWork transactions.
 * Zero dependency on Prisma types inside Domain Layer (DIP).
 */
export type TransactionContext = unknown;

export const UNIT_OF_WORK = Symbol('IUnitOfWork');
export const USER_REPOSITORY = Symbol('IUserRepository');
export const ACADEMIC_REPOSITORY = Symbol('IAcademicRepository');
export const BOOK_CATALOG_REPOSITORY = Symbol('IBookCatalogRepository');
export const BOOK_COPY_REPOSITORY = Symbol('IBookCopyRepository');
export const BORROW_REQUEST_REPOSITORY = Symbol('IBorrowRequestRepository');
export const BORROW_TRANSACTION_REPOSITORY = Symbol('IBorrowTransactionRepository');
export const POLICY_REPOSITORY = Symbol('IPolicyRepository');

export interface IUnitOfWork {
  runInTransaction<T>(work: (tx: TransactionContext) => Promise<T>): Promise<T>;
}

export interface IUserRepository {
  findByIdWithRbac(userId: string): Promise<UserEntity | null>;
  findByEmailOrUsername(identifier: string): Promise<UserEntity | null>;
  saveAuthState(user: UserEntity, tx?: TransactionContext): Promise<void>;
}

export interface IAcademicRepository {
  findBorrowerProfileByUserId(
    userId: string,
    tx?: TransactionContext,
  ): Promise<IBorrowerProfile | null>;
  findActiveAcademicYear(tx?: TransactionContext): Promise<AcademicYearEntity | null>;
}

export interface CatalogFilterCriteria {
  keyword?: string;
  categoryId?: string;
  authorId?: string;
  gradeLevel?: number;
  availableOnly?: boolean;
  page?: number;
  limit?: number;
}

export interface IBookCatalogRepository {
  findById(bookId: string, tx?: TransactionContext): Promise<BookEntity | null>;
  search(criteria: CatalogFilterCriteria): Promise<{ items: BookEntity[]; total: number }>;
  save(book: BookEntity, tx?: TransactionContext): Promise<void>;
}

export interface IBookCopyRepository {
  findById(copyId: string, tx?: TransactionContext): Promise<BookCopyEntity | null>;
  findByCopyCode(copyCode: string, tx?: TransactionContext): Promise<BookCopyEntity | null>;
  findByIdsForUpdate(copyIds: string[], tx: TransactionContext): Promise<BookCopyEntity[]>;
  findFirstAvailableForUpdate(
    bookId: string,
    excludedCopyIds: string[],
    tx: TransactionContext,
  ): Promise<BookCopyEntity | null>;
  countAvailableByBookIds(bookIds: string[], tx?: TransactionContext): Promise<Map<string, number>>;
  save(copy: BookCopyEntity, tx?: TransactionContext): Promise<void>;
}

export interface IBorrowRequestRepository {
  findById(requestId: string, tx?: TransactionContext): Promise<BorrowRequestEntity | null>;
  countOpenRequestsByUserId(userId: string, tx?: TransactionContext): Promise<number>;
  hasApprovedWaitingRequestForBooks(
    bookIds: string[],
    tx?: TransactionContext,
  ): Promise<boolean>;
  save(request: BorrowRequestEntity, tx?: TransactionContext): Promise<void>;
}

export interface IBorrowTransactionRepository {
  findById(transactionId: string, tx?: TransactionContext): Promise<BorrowTransactionEntity | null>;
  countActiveBorrowedCopiesByUserId(userId: string, tx?: TransactionContext): Promise<number>;
  countOverdueByUserId(userId: string, tx?: TransactionContext): Promise<number>;
  save(transaction: BorrowTransactionEntity, tx?: TransactionContext): Promise<void>;
}

export interface IPolicyRepository {
  findByTargetGroup(
    group: BorrowerPolicyGroup,
    tx?: TransactionContext,
  ): Promise<LibraryPolicyEntity | null>;
  save(policy: LibraryPolicyEntity, tx?: TransactionContext): Promise<void>;
}
