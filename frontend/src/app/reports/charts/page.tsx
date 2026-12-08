'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import { AppShell } from '@/components/AppShell';
import { ErrorState } from '@/components/ErrorState';
import { api, getErrorMessage } from '@/services/api';
import type { MonthlyLoansReport, ReportSummary } from '@/types/lms';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
);

export default function StatisticsChartsPage() {
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [monthly, setMonthly] = useState<MonthlyLoansReport>({
    months: [],
    values: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = () => {
    setLoading(true);
    setError(null);
    Promise.all([api.getReportSummary(), api.getMonthlyLoans()])
      .then(([s, m]) => {
        setSummary(s);
        setMonthly(m);
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <AppShell
      title="Biểu đồ thống kê"
      subtitle="Phân tích trực quan lưu thông mượn trả, tỷ lệ kho sách và cơ cấu thể loại từ NeonDB"
      actions={
        <Link href="/reports" className="btn-secondary">
          <ArrowLeft className="w-4 h-4" /> Báo cáo tổng hợp
        </Link>
      }
    >
      {error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : loading || !summary ? (
        <div className="card-surface p-8 text-center text-slate-400">
          Đang tải dữ liệu biểu đồ...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 card-surface p-6">
              <h3 className="text-base font-bold text-slate-900 mb-4">
                Số phiếu mượn theo tháng (6 tháng gần nhất)
              </h3>
              <div className="h-80">
                <Bar
                  data={{
                    labels: monthly.months,
                    datasets: [
                      {
                        label: 'Phiếu mượn',
                        data: monthly.values,
                        backgroundColor: '#2563EB',
                        borderRadius: 8,
                        maxBarThickness: 44,
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } },
                  }}
                />
              </div>
            </div>

            <div className="lg:col-span-5 card-surface p-6">
              <h3 className="text-base font-bold text-slate-900 mb-4">
                Tỷ lệ trạng thái kho sách
              </h3>
              <div className="h-80 flex items-center justify-center">
                <Doughnut
                  data={{
                    labels: ['Sẵn sàng', 'Đang mượn', 'Bảo trì'],
                    datasets: [
                      {
                        data: [
                          summary.bookStatus.available,
                          summary.bookStatus.borrowed,
                          summary.bookStatus.maintenance,
                        ],
                        backgroundColor: ['#10B981', '#2563EB', '#F59E0B'],
                        borderWidth: 0,
                      },
                    ],
                  }}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom' } },
                  }}
                />
              </div>
            </div>
          </div>

          <div className="card-surface p-6">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              Cơ cấu đầu sách theo thể loại
            </h3>
            <div className="h-72">
              <Bar
                data={{
                  labels: summary.categories.map((c) => c.name),
                  datasets: [
                    {
                      label: 'Số đầu sách',
                      data: summary.categories.map((c) => c.count),
                      backgroundColor: '#4F46E5',
                      borderRadius: 8,
                      maxBarThickness: 36,
                    },
                  ],
                }}
                options={{
                  indexAxis: 'y',
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  scales: { x: { beginAtZero: true, ticks: { stepSize: 1 } } },
                }}
              />
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
