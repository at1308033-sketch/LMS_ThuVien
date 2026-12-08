import { ReaderType } from '@prisma/client';
import { BorrowingPolicyFactory } from './borrowing-policy.strategy';

describe('BorrowingPolicyFactory (Strategy Pattern)', () => {
  const factory = new BorrowingPolicyFactory();

  it('returns correct limits for STUDENT', () => {
    const p = factory.getPolicy(ReaderType.STUDENT);
    expect(p.maxConcurrentBooks).toBe(5);
    expect(p.defaultLoanDays).toBe(14);
  });

  it('returns expanded limits for LECTURER', () => {
    const p = factory.getPolicy(ReaderType.LECTURER);
    expect(p.maxConcurrentBooks).toBe(10);
    expect(p.defaultLoanDays).toBe(30);
  });

  it('returns conservative limits for PUBLIC reader', () => {
    const p = factory.getPolicy(ReaderType.PUBLIC);
    expect(p.maxConcurrentBooks).toBe(3);
    expect(p.defaultLoanDays).toBe(7);
  });
});
