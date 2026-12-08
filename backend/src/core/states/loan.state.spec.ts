import { BadRequestException } from '@nestjs/common';
import { LoanStatus } from '@prisma/client';
import { LoanStateFactory } from './loan.state';

describe('LoanStateFactory (State Pattern)', () => {
  const factory = new LoanStateFactory();

  it('allows renewing a BORROWED loan up to 2 times and rejects the 3rd', () => {
    const state = factory.getState(LoanStatus.BORROWED);
    expect(() => state.assertCanRenew(0)).not.toThrow();
    expect(() => state.assertCanRenew(1)).not.toThrow();
    expect(() => state.assertCanRenew(2)).toThrow(BadRequestException);
    expect(() => state.assertCanReturn()).not.toThrow();
  });

  it('allows returning an OVERDUE loan and blocks excess renewal', () => {
    const state = factory.getState(LoanStatus.OVERDUE);
    expect(() => state.assertCanReturn()).not.toThrow();
    expect(() => state.assertCanRenew(1)).toThrow(BadRequestException);
  });

  it('forbids renewing or returning an already RETURNED loan', () => {
    const state = factory.getState(LoanStatus.RETURNED);
    expect(() => state.assertCanRenew(0)).toThrow(BadRequestException);
    expect(() => state.assertCanReturn()).toThrow(BadRequestException);
  });
});
