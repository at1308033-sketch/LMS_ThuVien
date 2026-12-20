import {
  AccountStatus,
  BorrowerPolicyGroup,
  EducationStage,
  ReaderCardStatus,
} from '../enums/library.enums';
import {
  DomainForbiddenException,
  DomainValidationException,
} from '../exceptions/domain.exception';
import { LibraryCardNumber } from '../value-objects/library-identifiers.vo';

export interface IBorrowerProfile {
  getUserId(): string;
  getFullName(): string;
  getPolicyGroup(): BorrowerPolicyGroup;
  canBorrow(): boolean;
  assertCanBorrow(): void;
  getCardNumber(): LibraryCardNumber;
}

export interface AcademicYearProps {
  id: string;
  code: string;
  name: string;
  startDate: Date;
  endDate: Date;
  isActive: boolean;
}

export class AcademicYearEntity {
  constructor(private readonly props: AcademicYearProps) {
    if (props.endDate <= props.startDate) {
      throw new DomainValidationException(
        'INVALID_ACADEMIC_YEAR_DATES',
        'Ngày kết thúc năm học phải lớn hơn ngày bắt đầu.',
      );
    }
  }

  get id(): string {
    return this.props.id;
  }
  get code(): string {
    return this.props.code;
  }
  get isActive(): boolean {
    return this.props.isActive;
  }

  isActiveOn(date: Date): boolean {
    return this.props.isActive && date >= this.props.startDate && date <= this.props.endDate;
  }

  activate(): void {
    this.props.isActive = true;
  }

  deactivate(): void {
    this.props.isActive = false;
  }
}

export interface SchoolClassProps {
  id: string;
  academicYearId: string;
  name: string;
  gradeLevel: number;
  educationStage: EducationStage;
  academicYearActive: boolean;
  deletedAt?: Date | null;
}

export class SchoolClassEntity {
  constructor(private readonly props: SchoolClassProps) {
    SchoolClassEntity.deriveEducationStage(props.gradeLevel);
  }

  static deriveEducationStage(gradeLevel: number): EducationStage {
    if (!Number.isInteger(gradeLevel) || gradeLevel < 1 || gradeLevel > 9) {
      throw new DomainValidationException(
        'INVALID_GRADE_LEVEL',
        'Khối lớp phải nằm trong khoảng từ 1 đến 9 (Tiểu học 1-5, THCS 6-9).',
      );
    }
    return gradeLevel <= 5 ? EducationStage.PRIMARY : EducationStage.SECONDARY;
  }

  get id(): string {
    return this.props.id;
  }
  get educationStage(): EducationStage {
    return SchoolClassEntity.deriveEducationStage(this.props.gradeLevel);
  }

  isActiveClass(): boolean {
    return !this.props.deletedAt && this.props.academicYearActive;
  }
}

export interface StudentProps {
  id: string;
  userId: string;
  fullName: string;
  accountStatus: AccountStatus;
  schoolClassId: string;
  className: string;
  gradeLevel: number;
  academicYearActive: boolean;
  studentCode: string;
  cardNumber: LibraryCardNumber;
  cardStatus: ReaderCardStatus;
  deletedAt?: Date | null;
}

export class StudentEntity implements IBorrowerProfile {
  private readonly stage: EducationStage;

  constructor(private readonly props: StudentProps) {
    this.stage = SchoolClassEntity.deriveEducationStage(props.gradeLevel);
  }

  getUserId(): string {
    return this.props.userId;
  }

  getFullName(): string {
    return this.props.fullName;
  }

  getEducationStage(): EducationStage {
    return this.stage;
  }

  getGradeLevel(): number {
    return this.props.gradeLevel;
  }

  getClassName(): string {
    return this.props.className;
  }

  getPolicyGroup(): BorrowerPolicyGroup {
    return this.stage === EducationStage.PRIMARY
      ? BorrowerPolicyGroup.PRIMARY_STUDENT
      : BorrowerPolicyGroup.SECONDARY_STUDENT;
  }

  canBorrow(): boolean {
    return (
      !this.props.deletedAt &&
      this.props.accountStatus === AccountStatus.ACTIVE &&
      this.props.cardStatus === ReaderCardStatus.ACTIVE &&
      this.props.academicYearActive
    );
  }

  assertCanBorrow(): void {
    if (this.props.accountStatus !== AccountStatus.ACTIVE) {
      throw new DomainForbiddenException(
        'ACCOUNT_INACTIVE',
        'Tài khoản học sinh hiện không hoạt động (BR-01).',
      );
    }
    if (this.props.deletedAt || this.props.cardStatus !== ReaderCardStatus.ACTIVE) {
      throw new DomainForbiddenException(
        'READER_CARD_INVALID',
        'Thẻ thư viện học sinh đang bị khóa hoặc hết hạn (BR-02).',
      );
    }
    if (!this.props.academicYearActive) {
      throw new DomainForbiddenException(
        'ACADEMIC_YEAR_INACTIVE',
        'Hồ sơ lớp học không thuộc năm học đang hoạt động (BR-02).',
      );
    }
  }

  getCardNumber(): LibraryCardNumber {
    return this.props.cardNumber;
  }
}

export interface TeacherProps {
  id: string;
  userId: string;
  fullName: string;
  accountStatus: AccountStatus;
  teacherCode: string;
  department?: string | null;
  cardNumber: LibraryCardNumber;
  cardStatus: ReaderCardStatus;
  deletedAt?: Date | null;
}

export class TeacherEntity implements IBorrowerProfile {
  constructor(private readonly props: TeacherProps) {}

  getUserId(): string {
    return this.props.userId;
  }

  getFullName(): string {
    return this.props.fullName;
  }

  getPolicyGroup(): BorrowerPolicyGroup {
    return BorrowerPolicyGroup.TEACHER;
  }

  canBorrow(): boolean {
    return (
      !this.props.deletedAt &&
      this.props.accountStatus === AccountStatus.ACTIVE &&
      this.props.cardStatus === ReaderCardStatus.ACTIVE
    );
  }

  assertCanBorrow(): void {
    if (this.props.accountStatus !== AccountStatus.ACTIVE) {
      throw new DomainForbiddenException(
        'ACCOUNT_INACTIVE',
        'Tài khoản giáo viên hiện không hoạt động (BR-01).',
      );
    }
    if (this.props.deletedAt || this.props.cardStatus !== ReaderCardStatus.ACTIVE) {
      throw new DomainForbiddenException(
        'READER_CARD_INVALID',
        'Thẻ thư viện giáo viên đang bị khóa hoặc hết hạn (BR-02).',
      );
    }
  }

  getCardNumber(): LibraryCardNumber {
    return this.props.cardNumber;
  }
}
