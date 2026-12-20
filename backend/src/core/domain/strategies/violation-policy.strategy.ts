import { PhysicalCondition } from '../enums/library.enums';
import { DomainConflictException } from '../exceptions/domain.exception';
import { LibraryPolicyEntity } from '../entities/library-policy.entity';

export interface ReturnViolationAssessment {
  shouldRecordIncident: boolean;
  compensationAmount: number;
  noteSummary: string | null;
}

export interface IViolationPolicyStrategy {
  assertNoOverdueBlock(overdueLoanCount: number): void;
  assessReturnCondition(
    condition: PhysicalCondition,
    unitPrice: number | null | undefined,
    policy: LibraryPolicyEntity,
    customNote?: string,
  ): ReturnViolationAssessment;
}

/**
 * High School library policy (THPT Khối 10-12):
 * - Overdue: no daily cash fine; blocks new borrowing/requests until overdue books are returned.
 * - Damaged / Lost: records violation incident + configurable compensation based on book price & policy rate.
 */
export class SchoolViolationPolicyStrategy implements IViolationPolicyStrategy {
  assertNoOverdueBlock(overdueLoanCount: number): void {
    if (overdueLoanCount > 0) {
      throw new DomainConflictException(
        'BORROWER_HAS_OVERDUE_BOOKS',
        `Bạn đọc hiện có ${overdueLoanCount} phiếu mượn quá hạn. Vui lòng hoàn trả sách quá hạn trước khi mượn tiếp.`,
      );
    }
  }

  assessReturnCondition(
    condition: PhysicalCondition,
    unitPrice: number | null | undefined,
    policy: LibraryPolicyEntity,
    customNote?: string,
  ): ReturnViolationAssessment {
    if (condition === PhysicalCondition.GOOD || condition === PhysicalCondition.WORN) {
      return {
        shouldRecordIncident: false,
        compensationAmount: 0,
        noteSummary: customNote?.trim() || null,
      };
    }

    const compensationAmount = policy.computeViolationCompensation(unitPrice, condition);
    const prefix =
      condition === PhysicalCondition.LOST
        ? 'Báo mất sách'
        : 'Ghi nhận trả sách hư hỏng';
    const noteSummary = customNote?.trim()
      ? `${prefix}: ${customNote.trim()}`
      : prefix;

    return {
      shouldRecordIncident: true,
      compensationAmount,
      noteSummary,
    };
  }
}
