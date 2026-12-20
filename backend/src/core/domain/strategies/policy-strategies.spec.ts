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

  const studentPolicy = new LibraryPolicyEntity({
    id: 'p-1',
    targetGroup: BorrowerPolicyGroup.STUDENT,
    maxConcurrentBooks: 4,
    defaultLoanDays: 14,
    maxRenewals: 1,
    renewalDays: 7,
    reservationHoldDays: 3,
    allowOverdueRenewal: false,
    damageCompensationRate: 1.0,
    isActive: true,
  });

  it('derives unified STUDENT policy group for THPT grade 10-12 and TEACHER for staff', () => {
    const grade10Student = new StudentEntity({
      id: 'st-1',
      userId: 'u-1',
      fullName: 'Nguyễn Minh An',
      accountStatus: AccountStatus.ACTIVE,
      schoolClassId: 'c-10a1',
      className: '10A1',
      gradeLevel: 10,
      academicYearActive: true,
      studentCode: 'HS-01',
      cardNumber: new LibraryCardNumber('LIB-HS-2026-0001'),
      cardStatus: ReaderCardStatus.ACTIVE,
    });

    const grade12Student = new StudentEntity({
      id: 'st-2',
      userId: 'u-2',
      fullName: 'Trần Minh Khôi',
      accountStatus: AccountStatus.ACTIVE,
      schoolClassId: 'c-12a1',
      className: '12A1',
      gradeLevel: 12,
      academicYearActive: true,
      studentCode: 'HS-02',
      cardNumber: new LibraryCardNumber('LIB-HS-2026-0002'),
      cardStatus: ReaderCardStatus.ACTIVE,
    });

    const teacher = new TeacherEntity({
      id: 'tc-0',
      userId: 'u-0',
      fullName: 'Cô Thu Hà',
      accountStatus: AccountStatus.ACTIVE,
      teacherCode: 'GV-00',
      cardNumber: new LibraryCardNumber('LIB-GV-2026-0000'),
      cardStatus: ReaderCardStatus.ACTIVE,
    });

    expect(grade10Student.getPolicyGroup()).toBe(BorrowerPolicyGroup.STUDENT);
    expect(grade12Student.getPolicyGroup()).toBe(BorrowerPolicyGroup.STUDENT);
    expect(teacher.getPolicyGroup()).toBe(BorrowerPolicyGroup.TEACHER);

    // THPT student policy limits to 4 books max
    expect(() =>
      borrowStrategy.validateBorrowEligibility(grade10Student, 4, 1, studentPolicy),
    ).toThrow(DomainConflictException);
    expect(() =>
      borrowStrategy.validateBorrowEligibility(grade10Student, 3, 1, studentPolicy),
    ).not.toThrow();
  });

  it('blocks inactive academic year or locked teacher accounts (BR-01, BR-02)', () => {
    const expiredYearStudent = new StudentEntity({
      id: 'st-3',
      userId: 'u-3',
      fullName: 'Lê Ngọc Linh',
      accountStatus: AccountStatus.ACTIVE,
      schoolClassId: 'c-old',
      className: '11A2',
      gradeLevel: 11,
      academicYearActive: false,
      studentCode: 'HS-03',
      cardNumber: new LibraryCardNumber('LIB-HS-2026-0003'),
      cardStatus: ReaderCardStatus.ACTIVE,
    });

    expect(() =>
      borrowStrategy.validateBorrowEligibility(expiredYearStudent, 0, 1, studentPolicy),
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
      studentPolicy,
    );
    expect(goodReturn.shouldRecordIncident).toBe(false);
    expect(goodReturn.compensationAmount).toBe(0);

    const damagedReturn = violationStrategy.assessReturnCondition(
      PhysicalCondition.DAMAGED,
      80000,
      studentPolicy,
      'Mất trang',
    );
    expect(damagedReturn.shouldRecordIncident).toBe(true);
    expect(damagedReturn.compensationAmount).toBe(80000);
    expect(damagedReturn.noteSummary).toContain('Mất trang');
  });
});
