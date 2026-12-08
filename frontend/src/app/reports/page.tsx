'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Download } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { api } from '@/services/api';
import type { ReportSummary } from '@/types/lms';

export default function ReportsPage() {
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getReportSummary()
      .then(setSummary)
      .finally(() => setLoading(false));
  }, []);

  const exportCsv = () => {
    if (!summary) return;
    const rows = [
      ['Chỉ tiêu', 'Giá trị'],
      ['Tổng số sách', summary.books],
      ['Sách sẵn sàng', summary.bookStatus.available],
      ['Sách đang mượn', summary.bookStatus.borrowed],
      ['Sách bảo trì', summary.bookStatus.maintenance],
      ['Tổng độc giả', summary.readers],
      ['Tổng phiếu mượn', summary.loans],
      ['Phiếu đang mở', summary.activeLoans],
      ['Phiếu trễ hạn', summary.overdueLoans],
      ['Tổng tiền phạt (VNĐ)', summary.fines],
      ['Tiền phạt chưa thu (VNĐ)', summary.unpaidFines],
    ];
    const csv = '\uFEFF' + rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bao-cao-thu-vien-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell
      title="Báo cáo tổng hợp"
      subtitle="Tổng quan số liệu hoạt động thư viện từ NeonDB PostgreSQL"
      actions={
        <div className="flex items-center gap-2">
          <Link href="/reports/charts" className="btn-secondary">
            <BarChart3 className="w-4 h-4" /> Xem biểu đồ
          </Link>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!summary}
            className="btn-primary"
          >
            <Download className="w-4 h-4" /> Xuất CSV
          </button>
        </div>
      }
    >
      {loading || !summary ? (
        <div className="card-surface p-8 text-center text-slate-400">
          Đang tổng hợp báo cáo...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card-surface p-5">
              <p className="text-xs font-bold uppercase text-slate-500">Tổng sách</p>
              <p className="text-3xl font-bold text-slate-900 mt-1">
                {summary.books}
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs font-bold uppercase text-slate-500">
                Tổng độc giả
              </p>
              <p className="text-3xl font-bold text-slate-900 mt-1">
                {summary.readers}
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs font-bold uppercase text-slate-500">
                Tổng phiếu mượn
              </p>
              <p className="text-3xl font-bold text-slate-900 mt-1">
                {summary.loans}
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs font-bold uppercase text-slate-500">
                Tổng tiền phạt
              </p>
              <p className="text-3xl font-bold text-rose-600 mt-1">
                {summary.fines.toLocaleString('vi-VN')} đ
              </p>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card-surface p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Phân bổ tình trạng sách
              </h3>
              <div className="space-y-3">
                {[
                  {
                    label: 'Sẵn sàng',
                    count: summary.bookStatus.available,
                    color: 'bg-emerald-500',
                  },
                  {
                    label: 'Đang mượn',
                    count: summary.bookStatus.borrowed,
                    color: 'bg-blue-500',
                  },
                  {
                    label: 'Bảo trì',
                    count: summary.bookStatus.maintenance,
                    color: 'bg-amber-500',
                  },
                ].map((row) => {
                  const pct = summary.books
                    ? Math.round((row.count / summary.books) * 100)
                    : 0;
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-slate-700">{row.label}</span>
                        <span className="text-slate-900">
                          {row.count} cuốn ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${row.color}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card-surface p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Thống kê theo thể loại
              </h3>
              <div className="divide-y divide-slate-100">
                {summary.categories.map((cat) => (
                  <div
                    key={cat.name}
                    className="py-2.5 flex items-center justify-between text-sm"
                  >
                    <span className="text-slate-700">{cat.name}</span>
                    <span className="font-bold text-slate-900">
                      {cat.count} đầu sách
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
