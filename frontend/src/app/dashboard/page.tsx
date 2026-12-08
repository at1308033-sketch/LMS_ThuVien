'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  BookMarked,
  Users,
  AlertTriangle,
  Plus,
  RotateCcw,
  CalendarClock,
  BookmarkCheck,
  ArrowRight,
  Bell,
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { AppShell } from '@/components/AppShell';
import { ErrorState } from '@/components/ErrorState';
import { api, getErrorMessage } from '@/services/api';
import type { MonthlyLoansReport, NotificationItem, ReportSummary } from '@/types/lms';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export default function DashboardPage() {
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [monthly, setMonthly] = useState<MonthlyLoansReport>({
    months: [],
    values: [],
  });
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = () => {
    setLoading(true);
    setError(null);
    Promise.all([
      api.getReportSummary(),
      api.getMonthlyLoans(),
      api.getNotifications(),
    ])
      .then(([s, m, n]) => {
        setSummary(s);
        setMonthly(m);
        setNotifications(n.slice(0, 5));
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const kpis = [
    {
      label: 'Tổng số đầu sách',
      value: summary?.books ?? 0,
      sub: `${summary?.bookStatus.available ?? 0} sẵn sàng • ${summary?.bookStatus.maintenance ?? 0} bảo trì`,
      icon: BookOpen,
      href: '/catalog',
      color: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Sách đang cho mượn',
      value: summary?.bookStatus.borrowed ?? 0,
      sub: `${summary?.activeLoans ?? 0} phiếu đang mở`,
      icon: BookMarked,
      href: '/loans',
      color: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Tổng độc giả',
      value: summary?.readers ?? 0,
      sub: `${summary?.pendingReservations ?? 0} phiếu đặt trước chờ xử lý`,
      icon: Users,
      href: '/readers',
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Phiếu trễ hạn',
      value: summary?.overdueLoans ?? 0,
      sub: `${(summary?.unpaidFines ?? 0).toLocaleString('vi-VN')}đ phạt chưa thu`,
      icon: AlertTriangle,
      href: '/fines',
      color: 'bg-rose-50 text-rose-600',
    },
  ];

  const quickActions = [
    {
      label: 'Tạo phiếu mượn',
      desc: 'Lập phiếu kiểm tra hạn mức & trạng thái',
      href: '/loans/create',
      icon: Plus,
      tint: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Trả sách & Tính phạt',
      desc: 'Tự động tính phạt qua Strategy Pattern',
      href: '/loans/return',
      icon: RotateCcw,
      tint: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Gia hạn mượn',
      desc: 'Kiểm soát tối đa 2 lần gia hạn',
      href: '/loans/renew',
      icon: CalendarClock,
      tint: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Quản lý đặt trước',
      desc: `${summary?.pendingReservations ?? 0} yêu cầu đang chờ xử lý`,
      href: '/reservations',
      icon: BookmarkCheck,
      tint: 'bg-amber-50 text-amber-600',
    },
  ];

  return (
    <AppShell
      title="Tổng quan hệ thống"
      subtitle="Theo dõi lưu thông sách, độc giả, đặt trước và cảnh báo trễ hạn thời gian thực"
      actions={
        <div className="flex items-center gap-2">
          <Link href="/loans/create" className="btn-primary text-xs sm:text-sm">
            <Plus className="w-4 h-4" /> Tạo phiếu mượn
          </Link>
          <Link
            href="/loans/return"
            className="btn-secondary hidden sm:inline-flex text-xs sm:text-sm"
          >
            <RotateCcw className="w-4 h-4" /> Trả sách
          </Link>
        </div>
      }
    >
      {error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="card-surface p-6 h-32 animate-pulse bg-slate-100" />
            ))}
          </div>
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 card-surface h-80 animate-pulse bg-slate-100" />
            <div className="lg:col-span-4 card-surface h-80 animate-pulse bg-slate-100" />
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <Link
                  key={kpi.label}
                  href={kpi.href}
                  className="card-surface p-5 hover:border-blue-300 hover:shadow-md transition group"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {kpi.label}
                    </span>
                    <div
                      className={`p-2 rounded-xl ${kpi.color} group-hover:scale-105 transition`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-3xl font-bold text-slate-900">{kpi.value}</p>
                  <p className="text-xs text-slate-500 mt-1">{kpi.sub}</p>
                </Link>
              );
            })}
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {quickActions.map((qa) => {
              const Icon = qa.icon;
              return (
                <Link
                  key={qa.href}
                  href={qa.href}
                  className="card-surface p-4 flex items-center gap-3.5 hover:border-blue-300 hover:bg-blue-50/20 transition"
                >
                  <div className={`p-2.5 rounded-xl shrink-0 ${qa.tint}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {qa.label}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{qa.desc}</p>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Circulation Chart */}
            <div className="lg:col-span-8 card-surface p-6 flex flex-col">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Lưu lượng mượn sách 6 tháng gần nhất
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tổng hợp trực tiếp từ cơ sở dữ liệu NeonDB PostgreSQL
                  </p>
                </div>
                <Link
                  href="/reports/charts"
                  className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
                >
                  Xem biểu đồ chi tiết <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="h-72">
                <Bar
                  data={{
                    labels: monthly.months,
                    datasets: [
                      {
                        label: 'Số phiếu mượn',
                        data: monthly.values,
                        backgroundColor: '#2563EB',
                        borderRadius: 8,
                        maxBarThickness: 42,
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                      y: { beginAtZero: true, ticks: { stepSize: 1 } },
                    },
                  }}
                />
              </div>
            </div>

            {/* Recent Notifications */}
            <div className="lg:col-span-4 card-surface p-6 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Bell className="w-4 h-4 text-blue-600" /> Thông báo gần đây
                </h3>
                <Link
                  href="/notifications"
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Tất cả
                </Link>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto">
                {notifications.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-8">
                    Chưa có thông báo nào
                  </p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {n.title}
                        </p>
                        {!n.isRead && (
                          <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">{n.message}</p>
                      <p className="text-[10px] text-slate-400">
                        {new Date(n.date).toLocaleString('vi-VN')}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Bottom Grid: Top 5 Most Borrowed Books + Overdue Loans */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 card-surface p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-blue-600" /> Top 5 sách được mượn
                  nhiều nhất
                </h3>
                <Link
                  href="/reports"
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Xem báo cáo →
                </Link>
              </div>
              {!summary?.topBooks || summary.topBooks.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">
                  Chưa có dữ liệu lưu thông.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {summary.topBooks.map((b, idx) => (
                    <Link
                      key={b.code}
                      href={`/catalog/${encodeURIComponent(b.code)}`}
                      className="py-2.5 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg transition"
                    >
                      <div className="flex items-center gap-3 min-w-0 pr-3">
                        <span className="w-6 h-6 rounded-full bg-blue-50 text-blue-700 text-xs font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {b.title}
                          </p>
                          <p className="text-xs text-slate-500">
                            {b.code} • {b.author}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 shrink-0">
                        {b.borrowCount} lượt
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 card-surface p-6 border-rose-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-rose-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" /> Phiếu mượn quá hạn (
                  {summary?.overdueList?.length ?? 0})
                </h3>
                <Link
                  href="/loans/return"
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  Xử lý trả sách →
                </Link>
              </div>
              {!summary?.overdueList || summary.overdueList.length === 0 ? (
                <p className="text-sm text-emerald-600 bg-emerald-50/70 rounded-xl py-6 text-center font-medium">
                  Không có phiếu mượn nào quá hạn.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {summary.overdueList.slice(0, 5).map((item) => (
                    <Link
                      key={item.id}
                      href={`/loans/${encodeURIComponent(item.id)}`}
                      className="p-3 rounded-xl bg-rose-50/50 border border-rose-200/70 hover:bg-rose-50 transition flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {item.readerName}
                        </p>
                        <p className="text-xs text-slate-600">
                          {item.id} • Hạn {item.due} • {item.bookCount} cuốn
                        </p>
                      </div>
                      <span className="text-xs font-bold text-rose-700 shrink-0">
                        Trễ {item.overdueDays} ngày
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
