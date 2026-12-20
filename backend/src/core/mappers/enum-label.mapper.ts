export const BOOK_COPY_STATUS_LABELS: Record<string, string> = {
  AVAILABLE: 'Sẵn sàng',
  RESERVED: 'Đang giữ chỗ',
  BORROWED: 'Đang mượn',
  DAMAGED: 'Hư hỏng',
  LOST: 'Thất lạc',
};

export const PHYSICAL_CONDITION_LABELS: Record<string, string> = {
  GOOD: 'Tốt',
  WORN: 'Cũ nhẹ',
  DAMAGED: 'Hư hỏng',
  LOST: 'Mất',
};

export const BORROW_REQUEST_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
  CANCELLED: 'Đã hủy',
};

export const BORROW_TRANSACTION_STATUS_LABELS: Record<string, string> = {
  BORROWED: 'Đang mượn',
  OVERDUE: 'Quá hạn',
  RETURNED: 'Đã trả',
  LOST: 'Mất sách',
};

export const RENEWAL_STATUS_LABELS: Record<string, string> = {
  NONE: 'Chưa yêu cầu',
  PENDING: 'Chờ duyệt gia hạn',
  APPROVED: 'Đã duyệt gia hạn',
  REJECTED: 'Từ chối gia hạn',
};

export const EDUCATION_LEVEL_LABELS: Record<string, string> = {
  PRIMARY: 'Tiểu học (Khối 1-5)',
  SECONDARY: 'THCS (Khối 6-9)',
};

export const POLICY_GROUP_LABELS: Record<string, string> = {
  PRIMARY_STUDENT: 'Học sinh Tiểu học',
  SECONDARY_STUDENT: 'Học sinh THCS',
  TEACHER: 'Giáo viên',
};
