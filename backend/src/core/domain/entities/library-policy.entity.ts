import {
  BorrowerPolicyGroup,
  PhysicalCondition,
} from '../enums/library.enums';
import {
  DomainConflictException,
  DomainValidationException,
} from '../exceptions/domain.exception';

export interface LibraryPolicyProps {
  id: string;
  targetGroup: BorrowerPolicyGroup;
  maxConcurrentBooks: number;
  defaultLoanDays: number;
  maxRenewals: number;
  renewalDays: number;
  reservationHoldDays: number;
  allowOverdueRenewal: boolean;
  damageCompensationRate: number;
  isActive: boolean;
}

export class LibraryPolicyEntity {
  constructor(private readonly props: LibraryPolicyProps) {
    if (props.maxConcurrentBooks < 1 || props.defaultLoanDays < 1) {
      throw new DomainValidationException(
        'INVALID_POLICY_CONFIG',
        'Hạn mức mượn và số ngày mượn mặc định phải lớn hơn 0.',
      );
    }
    if (props.maxRenewals < 0 || props.renewalDays < 1 || props.reservationHoldDays < 1) {
      throw new DomainValidationException(
        'INVALID_POLICY_CONFIG',
        'Thông số gia hạn và ngày giữ chỗ không hợp lệ.',
      );
    }
  }

  get id(): string {
    return this.props.id;
  }
  get targetGroup(): BorrowerPolicyGroup {
    return this.props.targetGroup;
  }
  get maxConcurrentBooks(): number {
    return this.props.maxConcurrentBooks;
  }
  get defaultLoanDays(): number {
    return this.props.defaultLoanDays;
  }
  get maxRenewals(): number {
    return this.props.maxRenewals;
  }
  get renewalDays(): number {
    return this.props.renewalDays;
  }
  get reservationHoldDays(): number {
    return this.props.reservationHoldDays;
  }
  get allowOverdueRenewal(): boolean {
    return this.props.allowOverdueRenewal;
  }
  get damageCompensationRate(): number {
    return this.props.damageCompensationRate;
  }
  get isActive(): boolean {
    return this.props.isActive;
  }

  assertWithinBorrowLimit(currentActiveCount: number, requestedCount: number): void {
    if (requestedCount < 1) {
      throw new DomainValidationException(
        'EMPTY_BORROW_ITEMS',
        'Số lượng sách yêu cầu mượn phải tối thiểu là 1.',
      );
    }
    const projected = currentActiveCount + requestedCount;
    if (projected > this.props.maxConcurrentBooks) {
      throw new DomainConflictException(
        'BORROW_QUOTA_EXCEEDED',
        `Vượt hạn mức mượn tối đa (${currentActiveCount} đang giữ + ${requestedCount} mới > ${this.props.maxConcurrentBooks} cuốn theo chính sách ${this.props.targetGroup}).`,
      );
    }
  }

  computeDueDate(borrowDate: Date): Date {
    const due = new Date(borrowDate);
    due.setUTCDate(due.getUTCDate() + this.props.defaultLoanDays);
    return due;
  }

  computeHoldExpiration(reviewedAt: Date): Date {
    const exp = new Date(reviewedAt);
    exp.setUTCDate(exp.getUTCDate() + this.props.reservationHoldDays);
    return exp;
  }

  computeNextRenewalDueDate(currentDueDate: Date): Date {
    const next = new Date(currentDueDate);
    next.setUTCDate(next.getUTCDate() + this.props.renewalDays);
    return next;
  }

  computeViolationCompensation(
    unitPrice: number | null | undefined,
    condition: PhysicalCondition,
  ): number {
    if (condition !== PhysicalCondition.DAMAGED && condition !== PhysicalCondition.LOST) {
      return 0;
    }
    if (!unitPrice || unitPrice <= 0) return 0;
    return Math.round(unitPrice * this.props.damageCompensationRate);
  }
}
