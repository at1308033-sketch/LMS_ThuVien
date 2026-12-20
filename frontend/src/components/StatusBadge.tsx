'use client';

interface StatusBadgeProps {
  status: string;
}

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  AVAILABLE: { label: 'Còn sách (Sẵn sàng)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  RESERVED: { label: 'Đang giữ chỗ', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  BORROWED: { label: 'Đang mượn', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  DAMAGED: { label: 'Hư hỏng', cls: 'bg-orange-50 text-orange-700 border-orange-200' },
  LOST: { label: 'Thất lạc / Mất', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  PENDING: { label: 'Chờ duyệt', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  APPROVED: { label: 'Đã duyệt', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECTED: { label: 'Từ chối', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  CANCELLED: { label: 'Đã hủy', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  OVERDUE: { label: 'Quá hạn', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  RETURNED: { label: 'Đã trả', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  NONE: { label: 'Chưa yêu cầu', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  ACTIVE: { label: 'Hoạt động', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  LOCKED: { label: 'Đã khóa', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  INACTIVE: { label: 'Ngừng hoạt động', cls: 'bg-slate-100 text-slate-600 border-slate-200' },
  EXPIRED: { label: 'Hết hạn thẻ', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  GOOD: { label: 'Tốt', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  WORN: { label: 'Cũ nhẹ', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  PRIMARY: { label: 'Tiểu học (Khối 1-5)', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  SECONDARY: { label: 'THCS (Khối 6-9)', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const key = status.trim().toUpperCase();
  const mapped = STATUS_LABELS[key];
  if (mapped) {
    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${mapped.cls}`}
      >
        {mapped.label}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-slate-100 text-slate-700 border-slate-200 whitespace-nowrap">
      {status}
    </span>
  );
}
