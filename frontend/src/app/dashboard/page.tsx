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
import { api } from '@/services/api';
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

  useEffect(() => {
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
      .finally(() => setLoading(false));
  }, []);

  const kpis = [
    {
      label: 'Tổng số đầu sách',
      value: summary?.books ?? 0,
      sub: `${summary?.bookStatus.available ?? 0} sẵn sàng`,
      icon: BookOpen,
      color: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Sách đang cho mượn',
      value: summary?.bookStatus.borrowed ?? 0,
      sub: `${summary?.activeLoans ?? 0} phiếu đang mở`,
      icon: BookMarked,
      color: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Tổng độc giả',
      value: summary?.readers ?? 0,
      sub: 'Thành viên thư viện',
      icon: Users,
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Phiếu trễ hạn',
      value: summary?.overdueLoans ?? 0,
      sub: `${(summary?.unpaidFines ?? 0).toLocaleString('vi-VN')}đ phạt chưa thu`,
      icon: AlertTriangle,
      color: 'bg-rose-50 text-rose-600',
    },
  ];

  return (
    <AppShell
      title="Tổng quan hệ thống"
      subtitle="Theo dõi lưu thông sách, độc giả và cảnh báo trễ hạn thời gian thực"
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
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card-surface p-6 h-32 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="card-surface p-5 hover:border-blue-300 transition"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {kpi.label}
                    </span>
                    <div className={`p-2 rounded-xl ${kpi.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-3xl font-bold text-slate-900">{kpi.value}</p>
                  <p className="text-xs text-slate-500 mt-1">{kpi.sub}</p>
                </div>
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
                  Xem chi tiết <ArrowRight className="w-3.5 h-3.5" />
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
        </div>
      )}
    </AppShell>
  );
}
