import { EventEmitter2 } from '@nestjs/event-emitter';
import { StudentEntity } from '../../core/domain/entities/academic.entity';
import {
  BorrowRequestEntity,
  BorrowTransactionEntity,
} from '../../core/domain/entities/borrowing.entity';
import { BookCopyEntity } from '../../core/domain/entities/catalog.entity';
import { LibraryPolicyEntity } from '../../core/domain/entities/library-policy.entity';
import {
  AccountStatus,
  BookCopyStatus,
  BorrowItemStatus,
  BorrowRequestStatus,
  BorrowTransactionStatus,
  BorrowerPolicyGroup,
  PhysicalCondition,
  ReaderCardStatus,
  RenewalRequestStatus,
} from '../../core/domain/enums/library.enums';
import { DomainConflictException } from '../../core/domain/exceptions/domain.exception';
import { ConfigurableBorrowPolicyStrategy } from '../../core/domain/strategies/borrow-policy.strategy';
import { SchoolViolationPolicyStrategy } from '../../core/domain/strategies/violation-policy.strategy';
import {
  CopyBarcode,
  LibraryCardNumber,
} from '../../core/domain/value-objects/library-identifiers.vo';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import { BorrowingService } from './borrowing.service';

describe('BorrowingService (OOAD Use Cases & Business Rules)', () => {
  const librarian: any = {
    id: 'lib-1',
    username: 'librarian',
    email: 'lib@schoollib.vn',
    fullName: 'Cô Thư',
    roles: ['LIBRARIAN'],
    permissions: ['borrow-request:review', 'circulation:checkout', 'circulation:return'],
  };

  const highSchoolStudent = new StudentEntity({
    id: 'st-1',
    userId: 'u-st-1',
    fullName: 'Nguyễn Minh An',
    accountStatus: AccountStatus.ACTIVE,
    schoolClassId: 'cls-10a1',
    className: '10A1',
    gradeLevel: 10,
    academicYearActive: true,
    studentCode: 'HS-10A1-01',
    cardNumber: new LibraryCardNumber('LIB-HS-2026-0001'),
    cardStatus: ReaderCardStatus.ACTIVE,
  });

  const studentPolicy = new LibraryPolicyEntity({
    id: 'pol-student',
    targetGroup: BorrowerPolicyGroup.STUDENT,
    maxConcurrentBooks: 4,
    defaultLoanDays: 14,
    maxRenewals: 1,
    renewalDays: 7,
    reservationHoldDays: 3,
    allowOverdueRenewal: false,
    damageCompensationRate: 1.0,
    isActive: true,
  });

  function buildHarness() {
    const uow = {
      runInTransaction: jest.fn((work: any) => work('tx-ctx')),
    };
    const academicRepo = {
      findBorrowerProfileByUserId: jest.fn().mockResolvedValue(highSchoolStudent),
      findActiveAcademicYear: jest.fn(),
    };
    const policyRepo = {
      findByTargetGroup: jest.fn().mockResolvedValue(studentPolicy),
      save: jest.fn(),
    };
    const copyRepo = {
      findById: jest.fn(),
      findByCopyCode: jest.fn(),
      findByIdsForUpdate: jest.fn(),
      findFirstAvailableForUpdate: jest.fn(),
      countAvailableByBookIds: jest.fn(),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const requestRepo = {
      findById: jest.fn(),
      countOpenRequestsByUserId: jest.fn().mockResolvedValue(0),
      hasApprovedWaitingRequestForBooks: jest.fn().mockResolvedValue(false),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const txRepo = {
      findById: jest.fn(),
      countActiveBorrowedCopiesByUserId: jest.fn().mockResolvedValue(0),
      countOverdueByUserId: jest.fn().mockResolvedValue(0),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const eventEmitter = { emit: jest.fn() } as unknown as EventEmitter2;
    const prismaMock: any = {
      borrowRequest: { findUnique: jest.fn().mockResolvedValue({ id: 'req-1' }) },
      borrowTransaction: { findUnique: jest.fn().mockResolvedValue({ id: 'tx-1' }) },
      bookCopy: { findMany: jest.fn().mockResolvedValue([]) },
    };

    const service = new BorrowingService(
      uow,
      academicRepo,
      policyRepo,
      copyRepo,
      requestRepo,
      txRepo,
      new ConfigurableBorrowPolicyStrategy(),
      new SchoolViolationPolicyStrategy(),
      new DomainIdFactory(),
      eventEmitter,
      prismaMock,
    );
    return { service, academicRepo, policyRepo, copyRepo, requestRepo, txRepo, eventEmitter };
  }

  it('blocks borrow requests when student has overdue transactions', async () => {
    const { service, txRepo, copyRepo } = buildHarness();
    txRepo.countOverdueByUserId.mockResolvedValue(1);
    copyRepo.countAvailableByBookIds.mockResolvedValue(new Map([['bk-1', 2]]));

    await expect(
      service.createBorrowRequest(
        { id: 'u-st-1', email: 'st@schoollib.vn' } as any,
        { bookIds: ['bk-1'] },
      ),
    ).rejects.toThrow(DomainConflictException);
  });

  it('reserves an available copy and emits notification when librarian approves BorrowRequest (UC-09)', async () => {
    const { service, copyRepo, requestRepo, eventEmitter } = buildHarness();
    const pendingReq = new BorrowRequestEntity({
      id: 'req-1',
      requestCode: 'BR-2026-0001',
      requesterUserId: 'u-st-1',
      status: BorrowRequestStatus.PENDING,
      requestedAt: new Date(),
      items: [{ id: 'ri-1', bookId: 'bk-1', quantity: 1 }],
    });
    const availCopy = new BookCopyEntity({
      id: 'cp-1',
      bookId: 'bk-1',
      barcode: new CopyBarcode('CP-DM-001'),
      condition: PhysicalCondition.GOOD,
      status: BookCopyStatus.AVAILABLE,
    });

    requestRepo.findById.mockResolvedValue(pendingReq);
    copyRepo.findFirstAvailableForUpdate.mockResolvedValue(availCopy);

    await service.reviewBorrowRequest('req-1', librarian, { decision: 'APPROVE' });

    expect(availCopy.status).toBe(BookCopyStatus.RESERVED);
    expect(pendingReq.status).toBe(BorrowRequestStatus.APPROVED);
    expect(copyRepo.save).toHaveBeenCalledWith(availCopy, 'tx-ctx');
    expect(eventEmitter.emit).toHaveBeenCalled();
  });

  it('completes two-step renewal approval by librarian (UC-12)', async () => {
    const { service, txRepo, eventEmitter } = buildHarness();
    const txEntity = new BorrowTransactionEntity({
      id: 'tx-1',
      transactionCode: 'BT-2026-0001',
      borrowerUserId: 'u-st-1',
      librarianUserId: 'lib-1',
      policyId: 'pol-student',
      borrowDate: new Date('2026-10-01T00:00:00Z'),
      dueDate: new Date('2026-10-08T00:00:00Z'),
      renewCount: 0,
      renewalRequestStatus: RenewalRequestStatus.NONE,
      status: BorrowTransactionStatus.BORROWED,
      items: [{ id: 'bi-1', bookCopyId: 'cp-1', status: BorrowItemStatus.BORROWED }],
    });
    txRepo.findById.mockResolvedValue(txEntity);

    await service.requestRenewal('tx-1', { id: 'u-st-1', email: 'st@schoollib.vn' } as any);
    expect(txEntity.renewalRequestStatus).toBe(RenewalRequestStatus.PENDING);

    await service.reviewRenewal('tx-1', librarian, { approve: true, note: 'OK' });
    expect(txEntity.renewalRequestStatus).toBe(RenewalRequestStatus.APPROVED);
    expect(txEntity.renewCount).toBe(1);
    expect(txEntity.dueDate.toISOString().slice(0, 10)).toBe('2026-10-15');
    expect(eventEmitter.emit).toHaveBeenCalled();
  });
});
