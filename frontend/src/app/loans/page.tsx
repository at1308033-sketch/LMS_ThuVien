'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, RotateCcw, CalendarClock, Eye } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { api } from '@/services/api';
import type { Loan } from '@/types/lms';

export default function LoansPage() {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'all' | 'active' | 'overdue' | 'returned'>('all');

  useEffect(() => {
    api
      .getLoans()
      .then(setLoans)
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    if (tab === 'active') return loans.filter((l) => l.status === 'Đang mượn');
    if (tab === 'overdue') return loans.filter((l) => l.status === 'Quá hạn');
    if (tab === 'returned') return loans.filter((l) => l.status === 'Đã trả');
    return loans;
  }, [loans, tab]);

  return (
    <AppShell
      title="Quản lý mượn trả"
      subtitle="Theo dõi phiếu mượn, trả sách, gia hạn và kiểm soát vòng đời trạng thái"
      actions={
        <div className="flex items-center gap-2">
          <Link href="/loans/create" className="btn-primary text-xs sm:text-sm">
            <Plus className="w-4 h-4" /> Tạo phiếu
          </Link>
          <Link
            href="/loans/return"
            className="btn-secondary hidden sm:inline-flex text-xs sm:text-sm"
          >
            <RotateCcw className="w-4 h-4" /> Trả sách
          </Link>
          <Link
            href="/loans/renew"
            className="btn-secondary hidden md:inline-flex text-xs sm:text-sm"
          >
            <CalendarClock className="w-4 h-4" /> Gia hạn
          </Link>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'all', label: `Tất cả (${loans.length})` },
            {
              key: 'active',
              label: `Đang mượn (${loans.filter((l) => l.status === 'Đang mượn').length})`,
            },
            {
              key: 'overdue',
              label: `Quá hạn (${loans.filter((l) => l.status === 'Quá hạn').length})`,
            },
            {
              key: 'returned',
              label: `Đã trả (${loans.filter((l) => l.status === 'Đã trả').length})`,
            },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as any)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
                tab === item.key
                  ? 'bg-blue-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Mã phiếu</th>
                  <th className="px-5 py-3.5">Độc giả</th>
                  <th className="px-5 py-3.5">Sách mượn</th>
                  <th className="px-5 py-3.5">Ngày mượn / Hạn trả</th>
                  <th className="px-5 py-3.5">Trạng thái</th>
                  <th className="px-5 py-3.5 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                      Đang tải...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                      Không có phiếu mượn nào trong mục này.
                    </td>
                  </tr>
                ) : (
                  filtered.map((loan) => (
                    <tr key={loan.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-blue-600">
                        {loan.id}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {loan.readerName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {loan.readerId} {loan.readerType ? `• ${loan.readerType}` : ''}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-wrap gap-1">
                          {loan.books.map((code) => (
                            <span
                              key={code}
                              className="px-2 py-0.5 rounded-md bg-slate-100 font-mono text-xs text-slate-700"
                            >
                              {code}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        <p>Mượn: {loan.date}</p>
                        <p className="font-semibold text-slate-800">
                          Hạn: {loan.due}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={loan.status} />
                        {loan.overdueDays > 0 && (
                          <p className="text-[11px] text-rose-600 font-semibold mt-1">
                            Trễ {loan.overdueDays} ngày
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`/loans/${encodeURIComponent(loan.id)}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-600 hover:bg-blue-50"
                        >
                          <Eye className="w-3.5 h-3.5" /> Xem
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
