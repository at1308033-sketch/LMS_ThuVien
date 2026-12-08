import { BadRequestException } from '@nestjs/common';
import { BookStatus } from '@prisma/client';
import { BookStateFactory } from './book.state';

describe('BookStateFactory (State Pattern)', () => {
  const factory = new BookStateFactory();

  it('allows borrowing and reserving an AVAILABLE book', () => {
    const state = factory.getState(BookStatus.AVAILABLE);
    expect(() => state.assertCanBorrow('BK-1001')).not.toThrow();
    expect(() => state.assertCanReserve('BK-1001')).not.toThrow();
  });

  it('forbids borrowing a BORROWED book, but allows reserving it', () => {
    const state = factory.getState(BookStatus.BORROWED);
    expect(() => state.assertCanBorrow('BK-1002')).toThrow(BadRequestException);
    expect(() => state.assertCanReserve('BK-1002')).not.toThrow();
  });

  it('forbids both borrowing and reserving a MAINTENANCE book', () => {
    const state = factory.getState(BookStatus.MAINTENANCE);
    expect(() => state.assertCanBorrow('BK-1003')).toThrow(BadRequestException);
    expect(() => state.assertCanReserve('BK-1003')).toThrow(BadRequestException);
  });
});
