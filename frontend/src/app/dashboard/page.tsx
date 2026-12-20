'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpen,
  ClipboardCheck,
  Layers,
  Users,
} from 'lucide-react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { ReportOverview } from '@/types/lms';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

export default function DashboardPage() {
  const { hasRole } = useAuth();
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

  const kpis = data?.kpis;

  return (
    <AppShell
      title="Tổng quan Thư viện Trường THPT"
      subtitle="Theo dõi đầu sách, từng bản sao vật lý, lưu thông mượn trả và tình trạng quá hạn"
      requiredPermissions={['report:read']}
      actions={
        hasRole('LIBRARIAN') ? (
          <Link href="/circulation" className="btn-primary">
            Mở quầy Giao / Trả
          </Link>
        ) : (
          <Link href="/academic" className="btn-primary">
            Quản lý Học vụ
          </Link>
        )
      }
    >
      {loading || !kpis ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Đang tổng hợp số liệu thư viện...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card-surface p-5 space-y-1">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                <span>Đầu sách / Bản sao</span>
                <BookOpen className="w-4 h-4 text-blue-600" />
              </div>
              <p className="text-2xl font-bold text-slate-900">
                {kpis.totalTitles}{' '}
                <span className="text-sm font-medium text-slate-500">
                  ({kpis.totalCopies} bản)
                </span>
              </p>
              <p className="text-xs text-emerald-700 font-medium">
                Sẵn sàng mượn: {kpis.availableCopies} bản
              </p>
            </div>

            <div className="card-surface p-5 space-y-1">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                <span>Bản sao đang lưu thông</span>
                <Layers className="w-4 h-4 text-indigo-600" />
              </div>
              <p className="text-2xl font-bold text-slate-900">{kpis.borrowedCopies}</p>
              <p className="text-xs text-amber-700">Đang giữ chỗ: {kpis.reservedCopies} bản</p>
            </div>

            <div className="card-surface p-5 space-y-1">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                <span>Yêu cầu chờ thủ thư duyệt</span>
                <ClipboardCheck className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-2xl font-bold text-amber-600">
                {kpis.pendingRequests + kpis.pendingRenewals}
              </p>
              <p className="text-xs text-slate-500">
                {kpis.pendingRequests} mượn mới · {kpis.pendingRenewals} gia hạn
              </p>
            </div>

            <div className="card-surface p-5 space-y-1">
              <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
                <span>Quá hạn / Học sinh &amp; GV</span>
                <AlertTriangle className="w-4 h-4 text-rose-600" />
              </div>
              <p className="text-2xl font-bold text-rose-600">
                {kpis.overdueTransactions}
              </p>
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <Users className="w-3.5 h-3.5" /> {kpis.activeStudents} HS · {kpis.activeTeachers} GV
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card-surface p-5 space-y-4">
              <h2 className="font-bold text-slate-900">Trạng thái bản sao vật lý (BookCopy)</h2>
              <div className="h-64 flex items-center justify-center">
                <Doughnut
                  data={{
                    labels: ['Sẵn sàng', 'Giữ chỗ', 'Đang mượn', 'Hư hỏng', 'Thất lạc'],
                    datasets: [
                      {
                        data: [
                          kpis.availableCopies,
                          kpis.reservedCopies,
                          kpis.borrowedCopies,
                          kpis.damagedCopies,
                          kpis.lostCopies,
                        ],
                        backgroundColor: ['#10b981', '#f59e0b', '#3b82f6', '#f97316', '#e11d48'],
                      },
                    ],
                  }}
                  options={{ maintainAspectRatio: false }}
                />
              </div>
            </div>

            <div className="card-surface p-5 space-y-4">
              <h2 className="font-bold text-slate-900">Top đầu sách được mượn nhiều</h2>
              <div className="h-64">
                <Bar
                  data={{
                    labels: data.topBooks.map((b) =>
                      b.title.length > 26 ? `${b.title.slice(0, 26)}...` : b.title,
                    ),
                    datasets: [
                      {
                        label: 'Lượt mượn',
                        data: data.topBooks.map((b) => b.borrowCount),
                        backgroundColor: '#2563eb',
                        borderRadius: 6,
                      },
                    ],
                  }}
                  options={{ maintainAspectRatio: false }}
                />
              </div>
            </div>
          </div>

          <div className="card-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900">Danh sách phiếu mượn quá hạn cần nhắc trả</h2>
              <Link href="/reports" className="text-xs font-semibold text-blue-600 hover:underline">
                Xem báo cáo đầy đủ
              </Link>
            </div>
            {data.overdueList.length === 0 ? (
              <p className="text-sm text-slate-500">Không có giao dịch quá hạn.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2 pr-4">Mã phiếu</th>
                      <th className="py-2 pr-4">Bạn đọc</th>
                      <th className="py-2 pr-4">Đối tượng / Lớp</th>
                      <th className="py-2 pr-4">Sách quá hạn</th>
                      <th className="py-2 pr-4">Hạn trả</th>
                      <th className="py-2">Liên hệ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.overdueList.map((o) => (
                      <tr key={o.id}>
                        <td className="py-3 pr-4 font-mono text-xs font-semibold">{o.transactionCode}</td>
                        <td className="py-3 pr-4 font-medium">{o.borrowerName}</td>
                        <td className="py-3 pr-4">
                          <StatusBadge status={o.borrowerGroup} />
                          {o.borrowerClass && (
                            <span className="ml-2 text-xs text-slate-600">Lớp {o.borrowerClass}</span>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-xs">{o.titles.join(', ')}</td>
                        <td className="py-3 pr-4 text-xs text-rose-600 font-semibold">
                          {new Date(o.dueDate).toLocaleDateString('vi-VN')}
                        </td>
                        <td className="py-3 text-xs font-mono">{o.contactPhone ?? '-'}</td>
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
