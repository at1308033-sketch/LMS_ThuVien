import {
  BorrowItemStatus,
  BorrowRequestStatus,
  BorrowTransactionStatus,
  PhysicalCondition,
  RenewalRequestStatus,
} from '../enums/library.enums';
import {
  DomainConflictException,
  DomainForbiddenException,
  DomainValidationException,
  InvalidStateTransitionException,
} from '../exceptions/domain.exception';
import { LibraryPolicyEntity } from './library-policy.entity';

export interface BorrowRequestItemProps {
  id: string;
  bookId: string;
  quantity: number;
  assignedCopyId?: string | null;
}

export interface BorrowRequestProps {
  id: string;
  requestCode: string;
  requesterUserId: string;
  reviewedByUserId?: string | null;
  status: BorrowRequestStatus;
  requestedAt: Date;
  reviewedAt?: Date | null;
  holdExpiresAt?: Date | null;
  cancelledAt?: Date | null;
  rejectionReason?: string | null;
  notes?: string | null;
  items: BorrowRequestItemProps[];
}

export class BorrowRequestEntity {
  constructor(private readonly props: BorrowRequestProps) {
    if (!props.items.length) {
      throw new DomainValidationException(
        'EMPTY_BORROW_REQUEST',
        'Yêu cầu mượn phải có tối thiểu một đầu sách.',
      );
    }
  }

  get id(): string {
    return this.props.id;
  }
  get requestCode(): string {
    return this.props.requestCode;
  }
  get requesterUserId(): string {
    return this.props.requesterUserId;
  }
  get status(): BorrowRequestStatus {
    return this.props.status;
  }
  get items(): BorrowRequestItemProps[] {
    return this.props.items.map((item) => ({ ...item }));
  }

  approve(
    reviewerId: string,
    bookToCopyAssignments: Map<string, string>,
    holdExpiresAt: Date,
    now = new Date(),
  ): void {
    if (this.props.status !== BorrowRequestStatus.PENDING) {
      throw new InvalidStateTransitionException(
        'BorrowRequest',
        this.props.status,
        BorrowRequestStatus.APPROVED,
        'Chỉ yêu cầu đang chờ duyệt (PENDING) mới có thể duyệt.',
      );
    }
    for (const item of this.props.items) {
      const assigned = bookToCopyAssignments.get(item.bookId);
      if (!assigned) {
        throw new DomainConflictException(
          'MISSING_ASSIGNED_COPY',
          `Thiếu bản sao giữ chỗ cho đầu sách ${item.bookId}.`,
        );
      }
      item.assignedCopyId = assigned;
    }
    this.props.status = BorrowRequestStatus.APPROVED;
    this.props.reviewedByUserId = reviewerId;
    this.props.reviewedAt = now;
    this.props.holdExpiresAt = holdExpiresAt;
  }

  reject(reviewerId: string, reason: string, now = new Date()): void {
    if (this.props.status !== BorrowRequestStatus.PENDING) {
      throw new InvalidStateTransitionException(
        'BorrowRequest',
        this.props.status,
        BorrowRequestStatus.REJECTED,
        'Chỉ yêu cầu đang chờ duyệt (PENDING) mới có thể từ chối.',
      );
    }
    if (!reason || !reason.trim()) {
      throw new DomainValidationException(
        'REJECTION_REASON_REQUIRED',
        'Vui lòng nhập lý do khi từ chối yêu cầu mượn sách.',
      );
    }
    this.props.status = BorrowRequestStatus.REJECTED;
    this.props.reviewedByUserId = reviewerId;
    this.props.reviewedAt = now;
    this.props.rejectionReason = reason.trim();
  }

  cancel(requesterId: string, now = new Date()): void {
    if (this.props.requesterUserId !== requesterId) {
      throw new DomainForbiddenException(
        'FORBIDDEN_CANCEL_REQUEST',
        'Bạn không thể hủy yêu cầu mượn của người khác.',
      );
    }
    if (this.props.status !== BorrowRequestStatus.PENDING) {
      throw new InvalidStateTransitionException(
        'BorrowRequest',
        this.props.status,
        BorrowRequestStatus.CANCELLED,
        'Chỉ yêu cầu đang chờ duyệt (PENDING) mới có thể tự hủy.',
      );
    }
    this.props.status = BorrowRequestStatus.CANCELLED;
    this.props.cancelledAt = now;
  }

  snapshot(): BorrowRequestProps {
    return {
      ...this.props,
      items: this.props.items.map((i) => ({ ...i })),
    };
  }
}

export interface BorrowItemProps {
  id: string;
  bookCopyId: string;
  status: BorrowItemStatus;
  returnedAt?: Date | null;
  returnedToUserId?: string | null;
  returnCondition?: PhysicalCondition | null;
  violationNote?: string | null;
  compensationAmount?: number | null;
}

export interface BorrowTransactionProps {
  id: string;
  transactionCode: string;
  borrowerUserId: string;
  librarianUserId: string;
  borrowRequestId?: string | null;
  policyId: string;
  borrowDate: Date;
  dueDate: Date;
  returnDate?: Date | null;
  renewCount: number;
  renewalRequestStatus: RenewalRequestStatus;
  renewalRequestedAt?: Date | null;
  renewalReviewNote?: string | null;
  status: BorrowTransactionStatus;
  notes?: string | null;
  items: BorrowItemProps[];
}

export class BorrowTransactionEntity {
  constructor(private readonly props: BorrowTransactionProps) {
    if (!props.items.length) {
      throw new DomainValidationException(
        'EMPTY_BORROW_TRANSACTION',
        'Giao dịch mượn phải có tối thiểu một bản sao sách.',
      );
    }
  }

  get id(): string {
    return this.props.id;
  }
  get transactionCode(): string {
    return this.props.transactionCode;
  }
  get borrowerUserId(): string {
    return this.props.borrowerUserId;
  }
  get status(): BorrowTransactionStatus {
    return this.props.status;
  }
  get dueDate(): Date {
    return this.props.dueDate;
  }
  get renewCount(): number {
    return this.props.renewCount;
  }
  get renewalRequestStatus(): RenewalRequestStatus {
    return this.props.renewalRequestStatus;
  }
  get items(): BorrowItemProps[] {
    return this.props.items.map((item) => ({ ...item }));
  }

  returnItem(
    bookCopyId: string,
    condition: PhysicalCondition,
    returnDate: Date,
    receiverUserId: string,
    violationNote?: string,
    compensationAmount?: number,
  ): BorrowItemStatus {
    if (
      this.props.status === BorrowTransactionStatus.RETURNED ||
      this.props.status === BorrowTransactionStatus.LOST
    ) {
      throw new InvalidStateTransitionException(
        'BorrowTransaction',
        this.props.status,
        BorrowTransactionStatus.RETURNED,
        'Giao dịch mượn này đã kết thúc, không thể xác nhận trả thêm.',
      );
    }

    const item = this.props.items.find((i) => i.bookCopyId === bookCopyId);
    if (!item) {
      throw new DomainValidationException(
        'BOOK_COPY_NOT_IN_TRANSACTION',
        'Bản sao sách không thuộc giao dịch mượn này.',
      );
    }
    if (item.returnedAt || item.status === BorrowItemStatus.RETURNED || item.status === BorrowItemStatus.DAMAGED || item.status === BorrowItemStatus.LOST) {
      throw new DomainConflictException(
        'DUPLICATE_ITEM_RETURN',
        'Bản sao này đã được xác nhận trả trước đó (BR-05).',
      );
    }

    let nextItemStatus: BorrowItemStatus = BorrowItemStatus.RETURNED;
    if (condition === PhysicalCondition.LOST) {
      nextItemStatus = BorrowItemStatus.LOST;
    } else if (condition === PhysicalCondition.DAMAGED) {
      nextItemStatus = BorrowItemStatus.DAMAGED;
    }

    item.status = nextItemStatus;
    item.returnedAt = returnDate;
    item.returnedToUserId = receiverUserId;
    item.returnCondition = condition;
    item.violationNote = violationNote?.trim() || null;
    item.compensationAmount = compensationAmount ?? null;

    this.recomputeStatus(returnDate);
    return nextItemStatus;
  }

  private recomputeStatus(returnDate: Date): void {
    const allClosed = this.props.items.every(
      (i) =>
        i.status === BorrowItemStatus.RETURNED ||
        i.status === BorrowItemStatus.DAMAGED ||
        i.status === BorrowItemStatus.LOST,
    );
    if (!allClosed) return;

    const allLost = this.props.items.every((i) => i.status === BorrowItemStatus.LOST);
    this.props.status = allLost
      ? BorrowTransactionStatus.LOST
      : BorrowTransactionStatus.RETURNED;
    this.props.returnDate = returnDate;
  }

  requestRenewal(requesterId: string, now = new Date()): void {
    if (this.props.borrowerUserId !== requesterId) {
      throw new DomainForbiddenException(
        'FORBIDDEN_RENEWAL_REQUEST',
        'Chỉ người mượn sở hữu giao dịch mới được gửi yêu cầu gia hạn.',
      );
    }
    if (
      this.props.status === BorrowTransactionStatus.RETURNED ||
      this.props.status === BorrowTransactionStatus.LOST
    ) {
      throw new InvalidStateTransitionException(
        'BorrowTransaction',
        this.props.status,
        this.props.status,
        'Không thể yêu cầu gia hạn giao dịch đã kết thúc (BR-06).',
      );
    }
    if (this.props.renewalRequestStatus === RenewalRequestStatus.PENDING) {
      throw new DomainConflictException(
        'RENEWAL_ALREADY_PENDING',
        'Giao dịch đã có yêu cầu gia hạn đang chờ thủ thư duyệt.',
      );
    }
    this.props.renewalRequestStatus = RenewalRequestStatus.PENDING;
    this.props.renewalRequestedAt = now;
    this.props.renewalReviewNote = null;
  }

  approveRenewal(
    policy: LibraryPolicyEntity,
    hasCompetingApprovedRequest: boolean,
    note?: string,
  ): void {
    if (this.props.renewalRequestStatus !== RenewalRequestStatus.PENDING) {
      throw new DomainConflictException(
        'NO_PENDING_RENEWAL',
        'Giao dịch không có yêu cầu gia hạn ở trạng thái chờ duyệt.',
      );
    }
    if (
      this.props.status === BorrowTransactionStatus.RETURNED ||
      this.props.status === BorrowTransactionStatus.LOST
    ) {
      throw new InvalidStateTransitionException(
        'BorrowTransaction',
        this.props.status,
        BorrowTransactionStatus.BORROWED,
        'Không thể gia hạn giao dịch đã trả hoặc mất (BR-06).',
      );
    }
    if (
      this.props.status === BorrowTransactionStatus.OVERDUE &&
      !policy.allowOverdueRenewal
    ) {
      throw new DomainConflictException(
        'OVERDUE_RENEWAL_DISABLED',
        'Chính sách hiện hành không cho phép gia hạn khi sách đã quá hạn (BR-06).',
      );
    }
    if (this.props.renewCount >= policy.maxRenewals) {
      throw new DomainConflictException(
        'MAX_RENEWALS_REACHED',
        `Đã đạt giới hạn tối đa ${policy.maxRenewals} lần gia hạn theo chính sách.`,
      );
    }
    if (hasCompetingApprovedRequest) {
      throw new DomainConflictException(
        'BOOK_RESERVED_BY_OTHER',
        'Đầu sách đang có bạn đọc khác được duyệt giữ chỗ, không thể gia hạn.',
      );
    }

    this.props.dueDate = policy.computeNextRenewalDueDate(this.props.dueDate);
    this.props.renewCount += 1;
    this.props.renewalRequestStatus = RenewalRequestStatus.APPROVED;
    this.props.renewalReviewNote = note?.trim() || null;
  }

  rejectRenewal(reason: string): void {
    if (this.props.renewalRequestStatus !== RenewalRequestStatus.PENDING) {
      throw new DomainConflictException(
        'NO_PENDING_RENEWAL',
        'Giao dịch không có yêu cầu gia hạn ở trạng thái chờ duyệt.',
      );
    }
    this.props.renewalRequestStatus = RenewalRequestStatus.REJECTED;
    this.props.renewalReviewNote = reason?.trim() || 'Thủ thư từ chối gia hạn.';
  }

  markOverdue(now = new Date()): boolean {
    if (this.props.status !== BorrowTransactionStatus.BORROWED) return false;
    if (now <= this.props.dueDate) return false;

    this.props.status = BorrowTransactionStatus.OVERDUE;
    for (const item of this.props.items) {
      if (item.status === BorrowItemStatus.BORROWED) {
        item.status = BorrowItemStatus.OVERDUE;
      }
    }
    return true;
  }

  snapshot(): BorrowTransactionProps {
    return {
      ...this.props,
      items: this.props.items.map((i) => ({ ...i })),
    };
  }
}
