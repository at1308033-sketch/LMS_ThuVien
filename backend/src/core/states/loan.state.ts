import { BadRequestException, Injectable } from '@nestjs/common';
import { LoanStatus } from '@prisma/client';

/**
 * State Pattern: Encapsulates valid lifecycle transitions for a Loan entity.
 */
export interface ILoanState {
  readonly status: LoanStatus;
  readonly maxRenewals: number;
  assertCanRenew(currentRenewCount: number): void;
  assertCanReturn(): void;
}

class BorrowedLoanState implements ILoanState {
  readonly status = LoanStatus.BORROWED;
  readonly maxRenewals = 2;

  assertCanRenew(currentRenewCount: number): void {
    if (currentRenewCount >= this.maxRenewals) {
      throw new BadRequestException(
        `Phiếu mượn đã đạt giới hạn gia hạn tối đa (${this.maxRenewals} lần).`,
      );
    }
  }

  assertCanReturn(): void {
    // Valid transition: BORROWED -> RETURNED
  }
}

class OverdueLoanState implements ILoanState {
  readonly status = LoanStatus.OVERDUE;
  readonly maxRenewals = 1;

  assertCanRenew(currentRenewCount: number): void {
    if (currentRenewCount >= this.maxRenewals) {
      throw new BadRequestException(
        'Phiếu mượn quá hạn không thể tiếp tục gia hạn, vui lòng trả sách và thanh toán phạt.',
      );
    }
  }

  assertCanReturn(): void {
    // Valid transition: OVERDUE -> RETURNED
  }
}

class ReturnedLoanState implements ILoanState {
  readonly status = LoanStatus.RETURNED;
  readonly maxRenewals = 0;

  assertCanRenew(): void {
    throw new BadRequestException('Phiếu mượn đã trả sách, không thể gia hạn.');
  }

  assertCanReturn(): void {
    throw new BadRequestException('Phiếu mượn này đã được trả trước đó.');
  }
}

@Injectable()
export class LoanStateFactory {
  private readonly states: Record<LoanStatus, ILoanState> = {
    [LoanStatus.BORROWED]: new BorrowedLoanState(),
    [LoanStatus.OVERDUE]: new OverdueLoanState(),
    [LoanStatus.RETURNED]: new ReturnedLoanState(),
  };

  getState(status: LoanStatus): ILoanState {
    return this.states[status];
  }
}
