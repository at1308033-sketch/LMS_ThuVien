'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  Download,
  AlertTriangle,
  Award,
  BookOpen,
  Printer,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { api } from '@/services/api';
import type { ReportSummary } from '@/types/lms';

export default function ReportsPage() {
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [category, setCategory] = useState('Tất cả');

  const loadSummary = (params?: { from?: string; to?: string; category?: string }) => {
    setLoading(true);
    api
      .getReportSummary(params)
      .then(setSummary)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSummary();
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
      ['Đặt trước đang chờ', summary.pendingReservations ?? 0],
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
      subtitle="Phân tích kho sách, lưu thông, top tài liệu/độc giả và cảnh báo quá hạn từ NeonDB"
      actions={
        <div className="flex items-center gap-2 print:hidden">
          <Link href="/reports/charts" className="btn-secondary">
            <BarChart3 className="w-4 h-4" /> Xem biểu đồ
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!summary}
            className="btn-secondary"
          >
            <Printer className="w-4 h-4" /> In / PDF
          </button>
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
          {/* UC-06: Date Range & Category Filter */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadSummary({
                from: fromDate || undefined,
                to: toDate || undefined,
                category: category !== 'Tất cả' ? category : undefined,
              });
            }}
            className="card-surface p-4 flex flex-wrap items-end gap-3 print:hidden"
          >
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Từ ngày
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="input-field py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Đến ngày
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="input-field py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Thể loại sách
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="input-field py-2 text-xs min-w-[160px]"
              >
                <option value="Tất cả">Tất cả thể loại</option>
                {summary.categories.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn-primary py-2 text-xs">
              Áp dụng bộ lọc
            </button>
            {(fromDate || toDate || category !== 'Tất cả') && (
              <button
                type="button"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                  setCategory('Tất cả');
                  loadSummary();
                }}
                className="btn-secondary py-2 text-xs"
              >
                Xóa lọc
              </button>
            )}
          </form>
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
              <p className="text-xs text-slate-500 mt-1">
                {summary.pendingReservations ?? 0} phiếu đặt trước đang chờ
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs font-bold uppercase text-slate-500">
                Tổng tiền phạt
              </p>
              <p className="text-3xl font-bold text-rose-600 mt-1">
                {summary.fines.toLocaleString('vi-VN')} đ
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Chưa thu: {summary.unpaidFines.toLocaleString('vi-VN')} đ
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

          {/* Top Books & Top Readers */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card-surface p-6 space-y-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-600" /> Top sách mượn nhiều nhất
              </h3>
              {!summary.topBooks || summary.topBooks.length === 0 ? (
                <p className="text-sm text-slate-400">Chưa có dữ liệu lưu thông.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {summary.topBooks.map((b) => (
                    <Link
                      key={b.code}
                      href={`/catalog/${encodeURIComponent(b.code)}`}
                      className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg"
                    >
                      <div className="min-w-0 pr-3">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {b.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {b.code} • {b.author}
                        </p>
                      </div>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 shrink-0">
                        {b.borrowCount} lượt
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="card-surface p-6 space-y-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-600" /> Top độc giả tích cực
              </h3>
              {!summary.topReaders || summary.topReaders.length === 0 ? (
                <p className="text-sm text-slate-400">Chưa có dữ liệu mượn.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {summary.topReaders.map((r) => (
                    <Link
                      key={r.id}
                      href={`/readers/${encodeURIComponent(r.id)}`}
                      className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {r.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {r.id} • {r.card}
                        </p>
                      </div>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
                        {r.loanCount} phiếu
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Overdue alerts */}
          <div className="card-surface p-6 space-y-3">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600" /> Phiếu mượn đang quá
              hạn cần xử lý ({summary.overdueList?.length ?? 0})
            </h3>
            {!summary.overdueList || summary.overdueList.length === 0 ? (
              <p className="text-sm text-slate-400">
                Hiện không có phiếu mượn nào quá hạn.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {summary.overdueList.map((o) => (
                  <Link
                    key={o.id}
                    href={`/loans/${encodeURIComponent(o.id)}`}
                    className="py-3 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {o.id} — {o.readerName}
                      </p>
                      <p className="text-xs text-slate-500">
                        Hạn trả: {o.due} • {o.bookCount} cuốn sách
                      </p>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                      Trễ {o.overdueDays} ngày
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
