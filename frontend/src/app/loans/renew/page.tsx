'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CalendarClock } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { Loan } from '@/types/lms';

export default function RenewLoanPage() {
  const { showToast } = useToast();
  const [loans, setLoans] = useState<Loan[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [extraDays, setExtraDays] = useState(7);
  const [submitting, setSubmitting] = useState(false);

  const loadLoans = async () => {
    const all = await api.getLoans();
    const active = all.filter((l) => l.status !== 'Đã trả');
    setLoans(active);
    if (active.length > 0 && !selectedId) {
      setSelectedId(active[0].id);
    }
  };

  useEffect(() => {
    loadLoans();
  }, []);

  const selected = loans.find((l) => l.id === selectedId);
  const computedNewDue = selected
    ? new Date(new Date(selected.due).getTime() + extraDays * 86400000)
        .toISOString()
        .slice(0, 10)
    : '';

  const handleRenew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSubmitting(true);
    try {
      await api.updateLoan(selected.id, { due: computedNewDue });
      showToast(
        `Gia hạn phiếu ${selected.id} đến ${computedNewDue} thành công!`,
        'success',
      );
      await loadLoans();
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể gia hạn phiếu mượn'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Gia hạn phiếu mượn"
      subtitle="Kiểm soát số lần gia hạn tối đa bằng State Pattern (tối đa 2 lần cho phiếu đang mượn)"
      actions={
        <Link href="/loans" className="btn-secondary">
          <ArrowLeft className="w-4 h-4" /> Danh sách phiếu
        </Link>
      }
    >
      <div className="max-w-2xl mx-auto card-surface p-6 space-y-5">
        {loans.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-8">
            Không có phiếu mượn nào đang mở để gia hạn.
          </p>
        ) : (
          <form onSubmit={handleRenew} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Chọn phiếu mượn
              </label>
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="input-field"
              >
                {loans.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.id} — {l.readerName} (Hạn hiện tại: {l.due} • Đã gia hạn{' '}
                    {l.renewCount} lần)
                  </option>
                ))}
              </select>
            </div>

            {selected && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">
                    {selected.readerName}
                  </span>
                  <StatusBadge status={selected.status} />
                </div>
                <p className="text-xs text-slate-600">
                  Sách mượn: {selected.books.join(', ')}
                </p>
                <p className="text-xs text-slate-600">
                  Số lần đã gia hạn: <strong>{selected.renewCount}</strong>
                </p>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Gia hạn thêm
                </label>
                <select
                  value={extraDays}
                  onChange={(e) => setExtraDays(Number(e.target.value))}
                  className="input-field"
                >
                  <option value={7}>+ 7 ngày</option>
                  <option value={14}>+ 14 ngày</option>
                  <option value={30}>+ 30 ngày</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ngày hết hạn mới
                </label>
                <input
                  type="text"
                  disabled
                  value={computedNewDue}
                  className="input-field bg-slate-100 font-semibold"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3"
            >
              <CalendarClock className="w-4 h-4" />
              {submitting ? 'Đang cập nhật...' : 'Xác nhận gia hạn'}
            </button>
          </form>
        )}
      </div>
    </AppShell>
  );
}
