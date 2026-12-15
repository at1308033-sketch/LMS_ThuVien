import {
  BookStatus,
  FineStatus,
  LoanStatus,
  NotificationType,
  ReaderStatus,
  ReaderType,
  ReservationStatus,
  SupplierStatus,
  UserRole,
} from '@prisma/client';

/**
 * Bidirectional Mapper between strongly-typed PostgreSQL Enums and Vietnamese UI labels.
 * Keeps DB integrity strict while staying 100% compatible with Vietnamese UI conventions.
 */
export const BookStatusMapper = {
  toLabel(status: BookStatus): string {
    switch (status) {
      case BookStatus.AVAILABLE:
        return 'Sẵn sàng';
      case BookStatus.BORROWED:
        return 'Đang mượn';
      case BookStatus.MAINTENANCE:
        return 'Bảo trì';
    }
  },
  fromInput(input?: string): BookStatus {
    const norm = (input || '').trim().toLowerCase();
    if (norm === 'borrowed' || norm === 'đang mượn' || norm === 'dang muon') {
      return BookStatus.BORROWED;
    }
    if (norm === 'maintenance' || norm === 'bảo trì' || norm === 'bao tri') {
      return BookStatus.MAINTENANCE;
    }
    return BookStatus.AVAILABLE;
  },
};

export const ReaderTypeMapper = {
  toLabel(type: ReaderType): string {
    switch (type) {
      case ReaderType.STUDENT:
        return 'Sinh viên';
      case ReaderType.LECTURER:
        return 'Giảng viên';
      case ReaderType.PUBLIC:
        return 'Độc giả tự do';
    }
  },
  fromInput(input?: string): ReaderType {
    const norm = (input || '').trim().toLowerCase();
    if (norm === 'lecturer' || norm === 'giảng viên' || norm === 'giang vien') {
      return ReaderType.LECTURER;
    }
    if (norm === 'public' || norm === 'độc giả tự do' || norm === 'khach') {
      return ReaderType.PUBLIC;
    }
    return ReaderType.STUDENT;
  },
};

export const ReaderStatusMapper = {
  toLabel(status: ReaderStatus): string {
    return status === ReaderStatus.LOCKED ? 'Đã khóa' : 'Hoạt động';
  },
  fromInput(input?: string): ReaderStatus {
    const norm = (input || '').trim().toLowerCase();
    if (norm === 'locked' || norm === 'đã khóa' || norm === 'da khoa') {
      return ReaderStatus.LOCKED;
    }
    return ReaderStatus.ACTIVE;
  },
};

export const LoanStatusMapper = {
  toLabel(status: LoanStatus): string {
    switch (status) {
      case LoanStatus.BORROWED:
        return 'Đang mượn';
      case LoanStatus.OVERDUE:
        return 'Quá hạn';
      case LoanStatus.RETURNED:
        return 'Đã trả';
    }
  },
  fromInput(input?: string): LoanStatus {
    const norm = (input || '').trim().toLowerCase();
    if (norm === 'returned' || norm === 'đã trả' || norm === 'da tra') {
      return LoanStatus.RETURNED;
    }
    if (norm === 'overdue' || norm === 'quá hạn' || norm === 'qua han') {
      return LoanStatus.OVERDUE;
    }
    return LoanStatus.BORROWED;
  },
};

export const FineStatusMapper = {
  toLabel(status: FineStatus): string {
    return status === FineStatus.PAID ? 'Đã thu' : 'Chưa thu';
  },
  fromInput(input?: string): FineStatus {
    const norm = (input || '').trim().toLowerCase();
    if (norm === 'paid' || norm === 'đã thu' || norm === 'da thu') {
      return FineStatus.PAID;
    }
    return FineStatus.UNPAID;
  },
};

export const ReservationStatusMapper = {
  toLabel(status: ReservationStatus): string {
    switch (status) {
      case ReservationStatus.PENDING:
        return 'Chờ nhận';
      case ReservationStatus.NOTIFIED:
        return 'Đã thông báo';
      case ReservationStatus.FULFILLED:
        return 'Đã nhận sách';
      case ReservationStatus.CANCELLED:
        return 'Đã hủy';
    }
  },
  fromInput(input?: string): ReservationStatus {
    const norm = (input || '').trim().toLowerCase();
    if (norm === 'notified' || norm === 'đã thông báo') return ReservationStatus.NOTIFIED;
    if (norm === 'fulfilled' || norm === 'đã nhận sách') return ReservationStatus.FULFILLED;
    if (norm === 'cancelled' || norm === 'đã hủy') return ReservationStatus.CANCELLED;
    return ReservationStatus.PENDING;
  },
};

export const SupplierStatusMapper = {
  toLabel(status: SupplierStatus): string {
    return status === SupplierStatus.PAUSED ? 'Tạm dừng' : 'Đang hợp tác';
  },
  fromInput(input?: string): SupplierStatus {
    const norm = (input || '').trim().toLowerCase();
    if (norm === 'paused' || norm === 'tạm dừng' || norm === 'tam dung') {
      return SupplierStatus.PAUSED;
    }
    return SupplierStatus.ACTIVE;
  },
};

export const NotificationTypeMapper = {
  toLower(type: NotificationType): string {
    return type.toLowerCase();
  },
  fromInput(input?: string): NotificationType {
    const norm = (input || '').trim().toUpperCase();
    if (norm === 'SUCCESS') return NotificationType.SUCCESS;
    if (norm === 'WARNING') return NotificationType.WARNING;
    if (norm === 'ERROR') return NotificationType.ERROR;
    return NotificationType.INFO;
  },
};

export const UserRoleMapper = {
  toLabel(role: UserRole): string {
    switch (role) {
      case UserRole.ADMIN:
        return 'admin';
      case UserRole.STUDENT:
        return 'student';
      default:
        return 'librarian';
    }
  },
  fromInput(input?: string): UserRole {
    const norm = (input || '').trim().toUpperCase();
    if (norm === 'ADMIN' || norm === 'QUẢN TRỊ VIÊN') return UserRole.ADMIN;
    if (norm === 'STUDENT' || norm === 'SINH VIÊN' || norm === 'SINH VIEN') {
      return UserRole.STUDENT;
    }
    return UserRole.LIBRARIAN;
  },
};
