'use client';

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const norm = status.toLowerCase();

  let cls = 'bg-slate-100 text-slate-700 border-slate-200';
  if (
    norm.includes('sẵn sàng') ||
    norm.includes('hoạt động') ||
    norm.includes('đã trả') ||
    norm.includes('đã thu') ||
    norm.includes('đang hợp tác') ||
    norm.includes('đã nhận')
  ) {
    cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (
    norm.includes('đang mượn') ||
    norm.includes('chờ nhận') ||
    norm.includes('đã thông báo')
  ) {
    cls = 'bg-blue-50 text-blue-700 border-blue-200';
  } else if (
    norm.includes('quá hạn') ||
    norm.includes('đã khóa') ||
    norm.includes('chưa thu') ||
    norm.includes('đã hủy')
  ) {
    cls = 'bg-rose-50 text-rose-700 border-rose-200';
  } else if (norm.includes('bảo trì') || norm.includes('tạm dừng')) {
    cls = 'bg-amber-50 text-amber-700 border-amber-200';
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}`}
    >
      {status}
    </span>
  );
}
