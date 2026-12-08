import { ReaderType } from '@prisma/client';
import { FineStrategyFactory } from './fine-calculation.strategy';

describe('FineStrategyFactory & Fine Calculation Strategies (Strategy Pattern)', () => {
  const factory = new FineStrategyFactory();

  it('calculates student overdue fine at 5,000 VND/day/book with 0 grace days', () => {
    const strategy = factory.getStrategy(ReaderType.STUDENT);
    const result = strategy.calculate({ overdueDays: 4, bookCount: 2 });

    expect(result.strategyName).toBe('Sinh viên');
    expect(result.billableDays).toBe(4);
    expect(result.amount).toBe(40000);
  });

  it('applies 2 grace days and 3,000 VND/day rate for lecturers', () => {
    const strategy = factory.getStrategy(ReaderType.LECTURER);

    const withinGrace = strategy.calculate({ overdueDays: 2, bookCount: 1 });
    expect(withinGrace.billableDays).toBe(0);
    expect(withinGrace.amount).toBe(0);

    const beyondGrace = strategy.calculate({ overdueDays: 5, bookCount: 1 });
    expect(beyondGrace.billableDays).toBe(3);
    expect(beyondGrace.amount).toBe(9000);
  });

  it('calculates public reader overdue fine at 8,000 VND/day plus damage fee', () => {
    const strategy = factory.getStrategy(ReaderType.PUBLIC);
    const result = strategy.calculate({
      overdueDays: 3,
      bookCount: 1,
      damagedBooks: 1,
    });

    expect(result.dailyRate).toBe(8000);
    expect(result.damageFee).toBe(50000);
    expect(result.amount).toBe(74000);
  });
});
