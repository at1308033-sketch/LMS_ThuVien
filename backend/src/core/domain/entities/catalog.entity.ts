import { BookCopyStatus, PhysicalCondition } from '../enums/library.enums';
import {
  DomainConflictException,
  DomainValidationException,
  InvalidStateTransitionException,
} from '../exceptions/domain.exception';
import { CopyBarcode } from '../value-objects/library-identifiers.vo';

export interface BookProps {
  id: string;
  isbn?: string | null;
  title: string;
  subtitle?: string | null;
  categoryId: string;
  publisherId?: string | null;
  publishYear?: number | null;
  language: string;
  pageCount?: number | null;
  recommendedGradeMin?: number | null;
  recommendedGradeMax?: number | null;
  coverUrl?: string | null;
  description?: string | null;
  deletedAt?: Date | null;
}

export class BookEntity {
  constructor(private readonly props: BookProps) {
    if (!props.title || !props.title.trim()) {
      throw new DomainValidationException('INVALID_BOOK_TITLE', 'Nhan đề đầu sách không được để trống.');
    }
    BookEntity.validateGradeRange(props.recommendedGradeMin, props.recommendedGradeMax);
  }

  static validateGradeRange(min?: number | null, max?: number | null): void {
    if (min != null && (!Number.isInteger(min) || min < 10 || min > 12)) {
      throw new DomainValidationException(
        'INVALID_GRADE_RANGE',
        'Khối lớp THPT khuyến nghị tối thiểu phải từ Khối 10 đến Khối 12.',
      );
    }
    if (max != null && (!Number.isInteger(max) || max < 10 || max > 12)) {
      throw new DomainValidationException(
        'INVALID_GRADE_RANGE',
        'Khối lớp THPT khuyến nghị tối đa phải từ Khối 10 đến Khối 12.',
      );
    }
    if (min != null && max != null && min > max) {
      throw new DomainValidationException(
        'INVALID_GRADE_RANGE',
        'Khối lớp tối thiểu không được lớn hơn tối đa.',
      );
    }
  }

  get id(): string {
    return this.props.id;
  }
  get title(): string {
    return this.props.title;
  }
  snapshot(): BookProps {
    return { ...this.props };
  }
}

export interface BookCopyProps {
  id: string;
  bookId: string;
  barcode: CopyBarcode;
  shelfLocation?: string | null;
  condition: PhysicalCondition;
  status: BookCopyStatus;
  acquiredAt?: Date | null;
  acquisitionSource?: string | null;
  unitPrice?: number | null;
  notes?: string | null;
  deletedAt?: Date | null;
}

export class BookCopyEntity {
  constructor(private readonly props: BookCopyProps) {}

  get id(): string {
    return this.props.id;
  }
  get bookId(): string {
    return this.props.bookId;
  }
  get barcode(): CopyBarcode {
    return this.props.barcode;
  }
  get status(): BookCopyStatus {
    return this.props.status;
  }
  get condition(): PhysicalCondition {
    return this.props.condition;
  }
  get unitPrice(): number | null | undefined {
    return this.props.unitPrice;
  }

  isAvailable(): boolean {
    return !this.props.deletedAt && this.props.status === BookCopyStatus.AVAILABLE;
  }

  reserve(): void {
    if (this.props.deletedAt) {
      throw new DomainConflictException('COPY_DELETED', `Bản sao ${this.props.barcode} đã ngừng lưu hành.`);
    }
    if (this.props.status !== BookCopyStatus.AVAILABLE) {
      throw new InvalidStateTransitionException(
        'BookCopy',
        this.props.status,
        BookCopyStatus.RESERVED,
        `Bản sao ${this.props.barcode} hiện ở trạng thái ${this.props.status}, không thể giữ chỗ.`,
      );
    }
    this.props.status = BookCopyStatus.RESERVED;
  }

  releaseReservation(): void {
    if (this.props.status !== BookCopyStatus.RESERVED) {
      throw new InvalidStateTransitionException(
        'BookCopy',
        this.props.status,
        BookCopyStatus.AVAILABLE,
        `Chỉ bản sao đang giữ chỗ (RESERVED) mới có thể giải phóng.`,
      );
    }
    this.props.status = BookCopyStatus.AVAILABLE;
  }

  markBorrowed(allowReserved = false): void {
    if (this.props.deletedAt) {
      throw new DomainConflictException('COPY_DELETED', `Bản sao ${this.props.barcode} đã ngừng lưu hành.`);
    }
    const canCheckout =
      this.props.status === BookCopyStatus.AVAILABLE ||
      (allowReserved && this.props.status === BookCopyStatus.RESERVED);
    if (!canCheckout) {
      throw new InvalidStateTransitionException(
        'BookCopy',
        this.props.status,
        BookCopyStatus.BORROWED,
        `Bản sao ${this.props.barcode} hiện ở trạng thái ${this.props.status}, không thể giao mượn (BR-03).`,
      );
    }
    this.props.status = BookCopyStatus.BORROWED;
  }

  returnWithCondition(condition: PhysicalCondition): void {
    if (this.props.status !== BookCopyStatus.BORROWED) {
      throw new InvalidStateTransitionException(
        'BookCopy',
        this.props.status,
        BookCopyStatus.AVAILABLE,
        `Bản sao ${this.props.barcode} không ở trạng thái đang mượn.`,
      );
    }
    this.props.condition = condition;
    if (condition === PhysicalCondition.LOST) {
      this.props.status = BookCopyStatus.LOST;
    } else if (condition === PhysicalCondition.DAMAGED) {
      this.props.status = BookCopyStatus.DAMAGED;
    } else {
      this.props.status = BookCopyStatus.AVAILABLE;
    }
  }

  restoreFromDamaged(): void {
    if (this.props.status !== BookCopyStatus.DAMAGED) {
      throw new InvalidStateTransitionException(
        'BookCopy',
        this.props.status,
        BookCopyStatus.AVAILABLE,
        'Chỉ bản sao đang hư hỏng (DAMAGED) mới có thể phục hồi về sẵn sàng.',
      );
    }
    this.props.condition = PhysicalCondition.GOOD;
    this.props.status = BookCopyStatus.AVAILABLE;
  }

  snapshot(): BookCopyProps {
    return { ...this.props };
  }
}
