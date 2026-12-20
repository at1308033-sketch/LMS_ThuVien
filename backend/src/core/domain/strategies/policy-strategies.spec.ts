import {
  AccountStatus,
  BorrowerPolicyGroup,
  PhysicalCondition,
  ReaderCardStatus,
} from '../enums/library.enums';
import {
  DomainConflictException,
  DomainForbiddenException,
} from '../exceptions/domain.exception';
import { LibraryCardNumber } from '../value-objects/library-identifiers.vo';
import { StudentEntity, TeacherEntity } from '../entities/academic.entity';
import { LibraryPolicyEntity } from '../entities/library-policy.entity';
import { ConfigurableBorrowPolicyStrategy } from './borrow-policy.strategy';
import { SchoolViolationPolicyStrategy } from './violation-policy.strategy';

describe('School Borrowing & Violation Policy Strategies (Pure OOP)', () => {
  const borrowStrategy = new ConfigurableBorrowPolicyStrategy();
  const violationStrategy = new SchoolViolationPolicyStrategy();

  const primaryPolicy = new LibraryPolicyEntity({
    id: 'p-1',
    targetGroup: BorrowerPolicyGroup.PRIMARY_STUDENT,
    maxConcurrentBooks: 2,
    defaultLoanDays: 7,
    maxRenewals: 1,
    renewalDays: 7,
    reservationHoldDays: 2,
    allowOverdueRenewal: false,
    damageCompensationRate: 1.0,
    isActive: true,
  });

  it('derives PRIMARY_STUDENT policy group for grade 1-5 and SECONDARY_STUDENT for grade 6-9', () => {
    const primaryStudent = new StudentEntity({
      id: 'st-1',
      userId: 'u-1',
      fullName: 'Bé An',
      accountStatus: AccountStatus.ACTIVE,
      schoolClassId: 'c-3a',
      className: '3A',
      gradeLevel: 3,
      academicYearActive: true,
      studentCode: 'HS-01',
      cardNumber: new LibraryCardNumber('LIB-HS-2026-0001'),
      cardStatus: ReaderCardStatus.ACTIVE,
    });

    const secondaryStudent = new StudentEntity({
      id: 'st-2',
      userId: 'u-2',
      fullName: 'Minh Khôi',
      accountStatus: AccountStatus.ACTIVE,
      schoolClassId: 'c-8a',
      className: '8A',
      gradeLevel: 8,
      academicYearActive: true,
      studentCode: 'HS-02',
      cardNumber: new LibraryCardNumber('LIB-HS-2026-0002'),
      cardStatus: ReaderCardStatus.ACTIVE,
    });

    expect(primaryStudent.getPolicyGroup()).toBe(BorrowerPolicyGroup.PRIMARY_STUDENT);
    expect(secondaryStudent.getPolicyGroup()).toBe(BorrowerPolicyGroup.SECONDARY_STUDENT);

    // Primary policy limits to 2 books max
    expect(() =>
      borrowStrategy.validateBorrowEligibility(primaryStudent, 2, 1, primaryPolicy),
    ).toThrow(DomainConflictException);
    expect(() =>
      borrowStrategy.validateBorrowEligibility(primaryStudent, 1, 1, primaryPolicy),
    ).not.toThrow();
  });

  it('blocks inactive academic year or locked teacher accounts (BR-01, BR-02)', () => {
    const expiredYearStudent = new StudentEntity({
      id: 'st-3',
      userId: 'u-3',
      fullName: 'Linh',
      accountStatus: AccountStatus.ACTIVE,
      schoolClassId: 'c-old',
      className: '5A',
      gradeLevel: 5,
      academicYearActive: false,
      studentCode: 'HS-03',
      cardNumber: new LibraryCardNumber('LIB-HS-2026-0003'),
      cardStatus: ReaderCardStatus.ACTIVE,
    });

    expect(() =>
      borrowStrategy.validateBorrowEligibility(expiredYearStudent, 0, 1, primaryPolicy),
    ).toThrow(DomainForbiddenException);

    const lockedTeacher = new TeacherEntity({
      id: 'tc-1',
      userId: 'u-4',
      fullName: 'Thầy Nam',
      accountStatus: AccountStatus.LOCKED,
      teacherCode: 'GV-01',
      cardNumber: new LibraryCardNumber('LIB-GV-2026-0001'),
      cardStatus: ReaderCardStatus.ACTIVE,
    });
    expect(lockedTeacher.canBorrow()).toBe(false);
    expect(() => lockedTeacher.assertCanBorrow()).toThrow(DomainForbiddenException);
  });

  it('enforces overdue borrow block without cash fine and calculates damage compensation', () => {
    expect(() => violationStrategy.assertNoOverdueBlock(1)).toThrow(
      DomainConflictException,
    );
    expect(() => violationStrategy.assertNoOverdueBlock(0)).not.toThrow();

    const goodReturn = violationStrategy.assessReturnCondition(
      PhysicalCondition.GOOD,
      80000,
      primaryPolicy,
    );
    expect(goodReturn.shouldRecordIncident).toBe(false);
    expect(goodReturn.compensationAmount).toBe(0);

    const damagedReturn = violationStrategy.assessReturnCondition(
      PhysicalCondition.DAMAGED,
      80000,
      primaryPolicy,
      'Mất trang',
    );
    expect(damagedReturn.shouldRecordIncident).toBe(true);
    expect(damagedReturn.compensationAmount).toBe(80000);
    expect(damagedReturn.noteSummary).toContain('Mất trang');
  });
});
