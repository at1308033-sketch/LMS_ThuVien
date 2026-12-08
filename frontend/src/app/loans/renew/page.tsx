'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CalendarClock, Search } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { Loan } from '@/types/lms';

export default function RenewLoanPage() {
  const { showToast } = useToast();
  const [loans, setLoans] = useState<Loan[]>([]);
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [extraDays, setExtraDays] = useState(14);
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

  const filteredLoans = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return loans;
    return loans.filter(
      (l) =>
        l.id.toLowerCase().includes(query) ||
        l.readerName.toLowerCase().includes(query) ||
        l.books.some((b) => b.toLowerCase().includes(query)),
    );
  }, [loans, q]);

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
      subtitle="Lựa chọn nhanh 7 / 14 / 21 ngày — kiểm soát State Pattern (tối đa 2 lần, chặn khi có người đặt trước)"
      actions={
        <Link href="/loans" className="btn-secondary">
          <ArrowLeft className="w-4 h-4" /> Danh sách phiếu
        </Link>
      }
    >
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 card-surface p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">
              Phiếu mượn đang mở ({filteredLoans.length})
            </h3>
            <div className="relative sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm mã phiếu, độc giả..."
                className="input-field pl-11 py-2 text-xs"
              />
            </div>
          </div>

          {filteredLoans.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-8">
              Không có phiếu mượn nào đang mở phù hợp.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredLoans.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setSelectedId(l.id)}
                  className={`w-full text-left p-4 rounded-xl border transition ${
                    selectedId === l.id
                      ? 'border-blue-500 bg-blue-50/70'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-xs font-bold text-blue-600">
                      {l.id}
                    </span>
                    <StatusBadge status={l.status} />
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    {l.readerName}
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    Sách: {l.books.join(', ')} • Hạn hiện tại: <strong>{l.due}</strong>{' '}
                    • Đã gia hạn: <strong>{l.renewCount}</strong> lần
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={handleRenew}
          className="lg:col-span-5 card-surface p-6 space-y-5"
        >
          <h3 className="text-base font-bold text-slate-900">
            Thiết lập thời gian gia hạn
          </h3>

          {!selected ? (
            <p className="text-sm text-slate-400">
              Chọn một phiếu mượn bên trái để gia hạn.
            </p>
          ) : (
            <>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1 text-sm">
                <p className="font-bold text-slate-900">
                  {selected.id} — {selected.readerName}
                </p>
                <p className="text-xs text-slate-600">
                  Hạn trả hiện tại: <strong>{selected.due}</strong> • Đã gia hạn{' '}
                  <strong>{selected.renewCount}/2</strong> lần
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Chọn nhanh thời gian gia hạn (TC06)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[7, 14, 21].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setExtraDays(days)}
                      className={`py-2.5 rounded-xl text-xs font-bold border transition ${
                        extraDays === days
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      + {days} ngày
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ngày hết hạn mới
                </label>
                <input
                  type="text"
                  disabled
                  value={computedNewDue}
                  className="input-field bg-slate-100 font-bold text-blue-700"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full py-3"
              >
                <CalendarClock className="w-4 h-4" />
                {submitting ? 'Đang cập nhật...' : 'Xác nhận gia hạn'}
              </button>
            </>
          )}
        </form>
      </div>
    </AppShell>
  );
}
