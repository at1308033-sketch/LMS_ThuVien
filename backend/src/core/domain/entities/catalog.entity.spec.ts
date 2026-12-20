import {
  BookCopyStatus,
  PhysicalCondition,
} from '../enums/library.enums';
import {
  DomainValidationException,
  InvalidStateTransitionException,
} from '../exceptions/domain.exception';
import { CopyBarcode } from '../value-objects/library-identifiers.vo';
import { BookCopyEntity, BookEntity } from './catalog.entity';

describe('Catalog Domain Entities (Book & BookCopy)', () => {
  it('validates grade level boundaries on BookEntity (1..9)', () => {
    expect(() =>
      BookEntity.validateGradeRange(5, 3),
    ).toThrow(DomainValidationException);
    expect(() =>
      BookEntity.validateGradeRange(0, 5),
    ).toThrow(DomainValidationException);
    expect(() =>
      BookEntity.validateGradeRange(1, 5),
    ).not.toThrow();
  });

  it('enforces BookCopy 5-state transitions (BR-03, BR-07)', () => {
    const copy = new BookCopyEntity({
      id: 'cp-1',
      bookId: 'bk-1',
      barcode: new CopyBarcode('CP-DM-001'),
      condition: PhysicalCondition.GOOD,
      status: BookCopyStatus.AVAILABLE,
    });

    copy.reserve();
    expect(copy.status).toBe(BookCopyStatus.RESERVED);

    // Reserved copy cannot be checked out without allowReserved=true
    expect(() => copy.markBorrowed(false)).toThrow(InvalidStateTransitionException);

    // Checking out a copy reserved for the requester succeeds
    copy.markBorrowed(true);
    expect(copy.status).toBe(BookCopyStatus.BORROWED);

    // Returning in WORN condition releases back to AVAILABLE
    copy.returnWithCondition(PhysicalCondition.WORN);
    expect(copy.status).toBe(BookCopyStatus.AVAILABLE);
    expect(copy.condition).toBe(PhysicalCondition.WORN);
  });

  it('marks BookCopy as DAMAGED or LOST upon damaged/lost return and restores repaired copy', () => {
    const copy = new BookCopyEntity({
      id: 'cp-2',
      bookId: 'bk-1',
      barcode: new CopyBarcode('CP-DM-002'),
      condition: PhysicalCondition.GOOD,
      status: BookCopyStatus.AVAILABLE,
    });

    copy.markBorrowed();
    copy.returnWithCondition(PhysicalCondition.DAMAGED);
    expect(copy.status).toBe(BookCopyStatus.DAMAGED);
    expect(() => copy.markBorrowed()).toThrow(InvalidStateTransitionException);

    copy.restoreFromDamaged();
    expect(copy.status).toBe(BookCopyStatus.AVAILABLE);
    expect(copy.condition).toBe(PhysicalCondition.GOOD);

    copy.markBorrowed();
    copy.returnWithCondition(PhysicalCondition.LOST);
    expect(copy.status).toBe(BookCopyStatus.LOST);
  });
});
