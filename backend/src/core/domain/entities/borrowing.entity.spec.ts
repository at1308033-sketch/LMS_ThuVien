import {
  BorrowItemStatus,
  BorrowRequestStatus,
  BorrowTransactionStatus,
  BorrowerPolicyGroup,
  PhysicalCondition,
  RenewalRequestStatus,
} from '../enums/library.enums';
import {
  DomainConflictException,
  DomainForbiddenException,
  InvalidStateTransitionException,
} from '../exceptions/domain.exception';
import {
  BorrowRequestEntity,
  BorrowTransactionEntity,
} from './borrowing.entity';
import { LibraryPolicyEntity } from './library-policy.entity';

describe('Borrowing Domain Entities (BorrowRequest & BorrowTransaction)', () => {
  const policy = new LibraryPolicyEntity({
    id: 'pol-1',
    targetGroup: BorrowerPolicyGroup.SECONDARY_STUDENT,
    maxConcurrentBooks: 4,
    defaultLoanDays: 14,
    maxRenewals: 1,
    renewalDays: 7,
    reservationHoldDays: 3,
    allowOverdueRenewal: false,
    damageCompensationRate: 1,
    isActive: true,
  });

  it('enforces BorrowRequest approve, reject, and owner-only cancel', () => {
    const req = new BorrowRequestEntity({
      id: 'req-1',
      requestCode: 'BR-2026-0001',
      requesterUserId: 'student-1',
      status: BorrowRequestStatus.PENDING,
      requestedAt: new Date('2026-10-01T00:00:00Z'),
      items: [{ id: 'ri-1', bookId: 'bk-1', quantity: 1 }],
    });

    expect(() => req.cancel('student-2')).toThrow(DomainForbiddenException);

    req.approve(
      'librarian-1',
      new Map([['bk-1', 'cp-1']]),
      new Date('2026-10-04T00:00:00Z'),
    );
    expect(req.status).toBe(BorrowRequestStatus.APPROVED);
    expect(req.items[0].assignedCopyId).toBe('cp-1');
    expect(() => req.reject('librarian-1', 'Late')).toThrow(
      InvalidStateTransitionException,
    );
  });

  it('guards against duplicate item returns (BR-05) and computes partial/full return state (BR-07)', () => {
    const tx = new BorrowTransactionEntity({
      id: 'tx-1',
      transactionCode: 'BT-2026-0001',
      borrowerUserId: 'student-1',
      librarianUserId: 'librarian-1',
      policyId: policy.id,
      borrowDate: new Date('2026-10-01T00:00:00Z'),
      dueDate: new Date('2026-10-15T00:00:00Z'),
      renewCount: 0,
      renewalRequestStatus: RenewalRequestStatus.NONE,
      status: BorrowTransactionStatus.BORROWED,
      items: [
        { id: 'bi-1', bookCopyId: 'cp-1', status: BorrowItemStatus.BORROWED },
        { id: 'bi-2', bookCopyId: 'cp-2', status: BorrowItemStatus.BORROWED },
      ],
    });

    const firstStatus = tx.returnItem(
      'cp-1',
      PhysicalCondition.GOOD,
      new Date('2026-10-10T00:00:00Z'),
      'librarian-1',
    );
    expect(firstStatus).toBe(BorrowItemStatus.RETURNED);
    expect(tx.status).toBe(BorrowTransactionStatus.BORROWED);

    expect(() =>
      tx.returnItem('cp-1', PhysicalCondition.GOOD, new Date(), 'librarian-1'),
    ).toThrow(DomainConflictException);

    const secondStatus = tx.returnItem(
      'cp-2',
      PhysicalCondition.DAMAGED,
      new Date('2026-10-11T00:00:00Z'),
      'librarian-1',
      'Rách bìa',
      65000,
    );
    expect(secondStatus).toBe(BorrowItemStatus.DAMAGED);
    expect(tx.status).toBe(BorrowTransactionStatus.RETURNED);
  });

  it('enforces two-step Librarian-approved renewal and BR-06/BR-08 limits', () => {
    const tx = new BorrowTransactionEntity({
      id: 'tx-2',
      transactionCode: 'BT-2026-0002',
      borrowerUserId: 'student-1',
      librarianUserId: 'librarian-1',
      policyId: policy.id,
      borrowDate: new Date('2026-10-01T00:00:00Z'),
      dueDate: new Date('2026-10-15T00:00:00Z'),
      renewCount: 0,
      renewalRequestStatus: RenewalRequestStatus.NONE,
      status: BorrowTransactionStatus.BORROWED,
      items: [{ id: 'bi-3', bookCopyId: 'cp-3', status: BorrowItemStatus.BORROWED }],
    });

    tx.requestRenewal('student-1');
    expect(tx.renewalRequestStatus).toBe(RenewalRequestStatus.PENDING);

    // Reject if a waiting approved request blocks renewal
    expect(() => tx.approveRenewal(policy, true)).toThrow(DomainConflictException);

    // Approve cleanly
    tx.approveRenewal(policy, false, 'Duyệt gia hạn lần 1');
    expect(tx.renewalRequestStatus).toBe(RenewalRequestStatus.APPROVED);
    expect(tx.renewCount).toBe(1);
    expect(tx.dueDate.toISOString().slice(0, 10)).toBe('2026-10-22');

    // Request second renewal -> exceeds maxRenewals (1) when librarian reviews
    tx.requestRenewal('student-1');
    expect(() => tx.approveRenewal(policy, false)).toThrow(DomainConflictException);
  });
});
