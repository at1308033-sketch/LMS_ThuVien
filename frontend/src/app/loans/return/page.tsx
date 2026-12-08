'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, RotateCcw, Calculator, Search } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { FineCalculationResult, Loan } from '@/types/lms';

export default function ReturnBookPage() {
  const { showToast } = useToast();
  const [loans, setLoans] = useState<Loan[]>([]);
  const [q, setQ] = useState('');
  const [selectedLoanId, setSelectedLoanId] = useState('');
  const [damagedBooks, setDamagedBooks] = useState(0);
  const [preview, setPreview] = useState<FineCalculationResult | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadActiveLoans = async () => {
    const all = await api.getLoans();
    const active = all.filter((l) => l.status !== 'Đã trả');
    setLoans(active);
    if (active.length > 0 && !selectedLoanId) {
      setSelectedLoanId(active[0].id);
    }
  };

  useEffect(() => {
    loadActiveLoans();
  }, []);

  useEffect(() => {
    if (!selectedLoanId) {
      setPreview(null);
      return;
    }
    api
      .previewLoanFine(selectedLoanId, damagedBooks)
      .then(setPreview)
      .catch(() => setPreview(null));
  }, [selectedLoanId, damagedBooks]);

  const handleReturn = async () => {
    if (!selectedLoanId) return;
    setSubmitting(true);
    try {
      const res = await api.updateLoan(selectedLoanId, {
        status: 'Đã trả',
        damagedBooks,
        autoCreateFine: true,
      });
      showToast(
        res.generatedFine
          ? `Đã trả sách & tự động lập phiếu phạt ${res.generatedFine.amount.toLocaleString('vi-VN')}đ`
          : 'Đã xác nhận trả sách thành công!',
        'success',
      );
      if (res.waitingReservationsCount && res.waitingReservationsCount > 0) {
        showToast(
          `Có ${res.waitingReservationsCount} phiếu đặt trước đang chờ cuốn sách này! Kiểm tra mục Đặt trước.`,
          'info',
        );
      }
      setSelectedLoanId('');
      setDamagedBooks(0);
      await loadActiveLoans();
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể xử lý trả sách'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredLoans = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return loans;
    return loans.filter(
      (l) =>
        l.id.toLowerCase().includes(query) ||
        l.readerName.toLowerCase().includes(query) ||
        l.readerId.toLowerCase().includes(query) ||
        l.books.some((b) => b.toLowerCase().includes(query)),
    );
  }, [loans, q]);

  const selectedLoan = loans.find((l) => l.id === selectedLoanId);

  return (
    <AppShell
      title="Trả sách & Tính phạt tự động"
      subtitle="Áp dụng Strategy Pattern tự động tính phí trễ hạn theo hạng độc giả và tình trạng sách"
      actions={
        <Link href="/loans" className="btn-secondary">
          <ArrowLeft className="w-4 h-4" /> Danh sách phiếu
        </Link>
      }
    >
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 card-surface p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">
              Chọn phiếu mượn cần trả ({filteredLoans.length})
            </h3>
            <div className="relative sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Quét/nhập mã phiếu, độc giả, mã sách..."
                className="input-field pl-11 py-2 text-xs"
              />
            </div>
          </div>
          {filteredLoans.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              Không tìm thấy phiếu mượn đang mở phù hợp.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredLoans.map((loan) => (
                <button
                  key={loan.id}
                  type="button"
                  onClick={() => setSelectedLoanId(loan.id)}
                  className={`w-full text-left p-4 rounded-xl border transition ${
                    selectedLoanId === loan.id
                      ? 'border-blue-500 bg-blue-50/70'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-xs font-bold text-blue-600">
                      {loan.id}
                    </span>
                    <StatusBadge status={loan.status} />
                  </div>
                  <p className="text-sm font-bold text-slate-900">
                    {loan.readerName}{' '}
                    <span className="font-normal text-slate-500">
                      ({loan.readerType})
                    </span>
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    Sách: {loan.books.join(', ')} • Hạn trả: {loan.due}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 card-surface p-6 space-y-5 h-fit">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-blue-600" />
            <h3 className="text-base font-bold text-slate-900">
              Dự tính tiền phạt (Strategy Pattern)
            </h3>
          </div>

          {!selectedLoan ? (
            <p className="text-sm text-slate-400">
              Chọn một phiếu mượn bên trái để kiểm tra.
            </p>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Số sách bị hư hỏng (50.000đ/cuốn)
                </label>
                <input
                  type="number"
                  min={0}
                  max={selectedLoan.books.length}
                  value={damagedBooks}
                  onChange={(e) => setDamagedBooks(Number(e.target.value) || 0)}
                  className="input-field"
                />
              </div>

              {preview && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Chiến lược áp dụng:</span>
                    <span className="font-semibold text-slate-900">
                      {preview.strategyName}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Đơn giá trễ hạn:</span>
                    <span className="font-semibold">
                      {preview.dailyRate.toLocaleString('vi-VN')} đ/ngày/cuốn
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Số ngày bị tính phạt:</span>
                    <span className="font-semibold">{preview.billableDays} ngày</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Phí hư hỏng:</span>
                    <span className="font-semibold">
                      {preview.damageFee.toLocaleString('vi-VN')} đ
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                    <span className="font-bold text-slate-900">Tổng tiền phạt:</span>
                    <span
                      className={`text-lg font-bold ${
                        preview.amount > 0 ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {preview.amount.toLocaleString('vi-VN')} đ
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 pt-1">{preview.reason}</p>
                </div>
              )}

              <button
                type="button"
                disabled={submitting}
                onClick={handleReturn}
                className="btn-primary w-full py-3"
              >
                <RotateCcw className="w-4 h-4" />
                {submitting ? 'Đang xử lý...' : 'Xác nhận trả sách'}
              </button>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
