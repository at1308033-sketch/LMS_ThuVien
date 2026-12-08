import { Injectable } from '@nestjs/common';
import { ReaderType } from '@prisma/client';

export interface FineCalculationInput {
  overdueDays: number;
  bookCount: number;
  damagedBooks?: number;
}

export interface FineCalculationResult {
  amount: number;
  billableDays: number;
  dailyRate: number;
  damageFee: number;
  strategyName: string;
  reason: string;
}

/**
 * Strategy Pattern (Open/Closed Principle):
 * Encapsulates fine calculation policies by ReaderType so new reader tiers
 * or fee policies can be added without modifying existing business logic.
 */
export interface IFineCalculationStrategy {
  readonly strategyName: string;
  readonly dailyRate: number;
  readonly graceDays: number;
  readonly damageFeePerBook: number;
  calculate(input: FineCalculationInput): FineCalculationResult;
}

abstract class BaseFineStrategy implements IFineCalculationStrategy {
  abstract readonly strategyName: string;
  abstract readonly dailyRate: number;
  abstract readonly graceDays: number;
  readonly damageFeePerBook = 50000;

  calculate(input: FineCalculationInput): FineCalculationResult {
    const billableDays = Math.max(0, input.overdueDays - this.graceDays);
    const bookCount = Math.max(1, input.bookCount);
    const overdueAmount = billableDays * this.dailyRate * bookCount;
    const damagedBooks = Math.max(0, input.damagedBooks ?? 0);
    const damageFee = damagedBooks * this.damageFeePerBook;
    const amount = overdueAmount + damageFee;

    const parts: string[] = [];
    if (billableDays > 0) {
      parts.push(
        `Quá hạn ${billableDays} ngày x ${bookCount} cuốn (${this.dailyRate.toLocaleString('vi-VN')}đ/ngày - ${this.strategyName})`,
      );
    }
    if (damagedBooks > 0) {
      parts.push(
        `Hư hỏng ${damagedBooks} cuốn (${this.damageFeePerBook.toLocaleString('vi-VN')}đ/cuốn)`,
      );
    }

    return {
      amount,
      billableDays,
      dailyRate: this.dailyRate,
      damageFee,
      strategyName: this.strategyName,
      reason: parts.length > 0 ? parts.join(' + ') : 'Không phát sinh tiền phạt',
    };
  }
}

export class StudentFineStrategy extends BaseFineStrategy {
  readonly strategyName = 'Sinh viên';
  readonly dailyRate = 5000;
  readonly graceDays = 0;
}

export class LecturerFineStrategy extends BaseFineStrategy {
  readonly strategyName = 'Giảng viên';
  readonly dailyRate = 3000;
  readonly graceDays = 2; // Giảng viên được miễn 2 ngày ân hạn
}

export class PublicReaderFineStrategy extends BaseFineStrategy {
  readonly strategyName = 'Độc giả tự do';
  readonly dailyRate = 8000;
  readonly graceDays = 0;
}

/**
 * Factory Pattern paired with Strategy Pattern:
 * Selects the appropriate IFineCalculationStrategy for a given ReaderType.
 */
@Injectable()
export class FineStrategyFactory {
  private readonly strategies: Record<ReaderType, IFineCalculationStrategy> = {
    [ReaderType.STUDENT]: new StudentFineStrategy(),
    [ReaderType.LECTURER]: new LecturerFineStrategy(),
    [ReaderType.PUBLIC]: new PublicReaderFineStrategy(),
  };

  getStrategy(readerType: ReaderType): IFineCalculationStrategy {
    return this.strategies[readerType] ?? this.strategies[ReaderType.STUDENT];
  }
}
