'use client';

import React, { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { ReportOverview } from '@/types/lms';

export default function ReportsPage() {
  const { showToast } = useToast();
  const [data, setData] = useState<ReportOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getReportOverview()
      .then(setData)
      .catch((err) => showToast(getErrorMessage(err), 'error'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      title="Báo cáo & Thống kê Thư viện"
      subtitle="Tổng hợp kho đầu sách, bản sao vật lý, top sách mượn nhiều và danh sách quá hạn"
      requiredPermissions={['report:read']}
      actions={
        <button type="button" onClick={() => window.print()} className="btn-secondary">
          <Printer className="w-4 h-4" /> In báo cáo
        </button>
      }
    >
      {loading || !data ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Đang tổng hợp báo cáo...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="card-surface p-4">
              <p className="text-xs text-slate-500">Tổng đầu sách</p>
              <p className="text-2xl font-bold mt-1">{data.kpis.totalTitles}</p>
            </div>
            <div className="card-surface p-4">
              <p className="text-xs text-slate-500">Tổng bản sao (Sẵn sàng)</p>
              <p className="text-2xl font-bold mt-1">
                {data.kpis.totalCopies} ({data.kpis.availableCopies})
              </p>
            </div>
            <div className="card-surface p-4">
              <p className="text-xs text-slate-500">Bản sao hư hỏng / mất</p>
              <p className="text-2xl font-bold text-orange-600 mt-1">
                {data.kpis.damagedCopies + data.kpis.lostCopies}
              </p>
            </div>
            <div className="card-surface p-4">
              <p className="text-xs text-slate-500">Giao dịch quá hạn</p>
              <p className="text-2xl font-bold text-rose-600 mt-1">
                {data.kpis.overdueTransactions}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card-surface p-5 space-y-3">
              <h2 className="font-bold text-slate-900">Phân bổ đầu sách theo thể loại</h2>
              <table className="w-full text-sm">
                <thead className="text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2 text-left">Thể loại</th>
                    <th className="py-2 text-right">Số đầu sách</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.categories.map((c) => (
                    <tr key={c.name}>
                      <td className="py-2.5">{c.name}</td>
                      <td className="py-2.5 text-right font-semibold">{c.bookCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="card-surface p-5 space-y-3">
              <h2 className="font-bold text-slate-900">Top sách được mượn nhiều</h2>
              <table className="w-full text-sm">
                <thead className="text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2 text-left">Nhan đề</th>
                    <th className="py-2 text-right">Lượt mượn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.topBooks.map((b) => (
                    <tr key={b.bookId}>
                      <td className="py-2.5">
                        <p className="font-medium">{b.title}</p>
                        <p className="text-xs text-slate-400">{b.category}</p>
                      </td>
                      <td className="py-2.5 text-right font-bold text-blue-700">
                        {b.borrowCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card-surface p-5 space-y-3">
            <h2 className="font-bold text-slate-900">Danh sách bạn đọc quá hạn</h2>
            {data.overdueList.length === 0 ? (
              <p className="text-sm text-slate-500">Không có trường hợp quá hạn.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2 pr-4">Mã phiếu</th>
                      <th className="py-2 pr-4">Họ tên</th>
                      <th className="py-2 pr-4">Đối tượng / Lớp</th>
                      <th className="py-2 pr-4">Sách quá hạn</th>
                      <th className="py-2">Hạn trả</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.overdueList.map((o) => (
                      <tr key={o.id}>
                        <td className="py-2.5 pr-4 font-mono text-xs">{o.transactionCode}</td>
                        <td className="py-2.5 pr-4 font-medium">{o.borrowerName}</td>
                        <td className="py-2.5 pr-4">
                          <StatusBadge status={o.borrowerGroup} />{' '}
                          {o.borrowerClass ? `Lớp ${o.borrowerClass}` : ''}
                        </td>
                        <td className="py-2.5 pr-4 text-xs">{o.titles.join(', ')}</td>
                        <td className="py-2.5 text-xs text-rose-600 font-semibold">
                          {new Date(o.dueDate).toLocaleDateString('vi-VN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
