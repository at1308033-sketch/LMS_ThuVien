import { IBorrowerProfile } from '../entities/academic.entity';
import { BorrowTransactionEntity } from '../entities/borrowing.entity';
import { LibraryPolicyEntity } from '../entities/library-policy.entity';

export interface IBorrowPolicyStrategy {
  validateBorrowEligibility(
    borrower: IBorrowerProfile,
    currentActiveAndPendingCount: number,
    requestedCount: number,
    policy: LibraryPolicyEntity,
  ): void;
  calculateDueDate(borrowDate: Date, policy: LibraryPolicyEntity): Date;
  calculateHoldExpiration(reviewedAt: Date, policy: LibraryPolicyEntity): Date;
  applyRenewalApproval(
    transaction: BorrowTransactionEntity,
    policy: LibraryPolicyEntity,
    hasCompetingApprovedRequest: boolean,
    note?: string,
  ): void;
}

export class ConfigurableBorrowPolicyStrategy implements IBorrowPolicyStrategy {
  validateBorrowEligibility(
    borrower: IBorrowerProfile,
    currentActiveAndPendingCount: number,
    requestedCount: number,
    policy: LibraryPolicyEntity,
  ): void {
    borrower.assertCanBorrow();
    policy.assertWithinBorrowLimit(currentActiveAndPendingCount, requestedCount);
  }

  calculateDueDate(borrowDate: Date, policy: LibraryPolicyEntity): Date {
    return policy.computeDueDate(borrowDate);
  }

  calculateHoldExpiration(reviewedAt: Date, policy: LibraryPolicyEntity): Date {
    return policy.computeHoldExpiration(reviewedAt);
  }

  applyRenewalApproval(
    transaction: BorrowTransactionEntity,
    policy: LibraryPolicyEntity,
    hasCompetingApprovedRequest: boolean,
    note?: string,
  ): void {
    transaction.approveRenewal(policy, hasCompetingApprovedRequest, note);
  }
}
