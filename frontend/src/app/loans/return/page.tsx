'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  RotateCcw,
  Calculator,
  Search,
  CheckSquare,
  Square,
} from 'lucide-react';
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
  const [selectedBookCodes, setSelectedBookCodes] = useState<string[]>([]);
  const [damagedBooks, setDamagedBooks] = useState(0);
  const [preview, setPreview] = useState<FineCalculationResult | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadActiveLoans = async () => {
    const all = await api.getLoans();
    const active = all.filter((l) => l.status !== 'Đã trả');
    setLoans(active);
    if (active.length > 0 && !active.some((l) => l.id === selectedLoanId)) {
      setSelectedLoanId(active[0].id);
    } else if (active.length === 0) {
      setSelectedLoanId('');
    }
  };

  useEffect(() => {
    loadActiveLoans();
  }, []);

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

  const unreturnedItems = useMemo(() => {
    if (!selectedLoan) return [];
    if (selectedLoan.bookDetails?.length) {
      return selectedLoan.bookDetails.filter((b) => !b.returned);
    }
    return selectedLoan.books.map((code) => ({
      code,
      title: code,
      author: '',
      returned: false,
    }));
  }, [selectedLoan]);

  useEffect(() => {
    setSelectedBookCodes(unreturnedItems.map((b) => b.code));
    setDamagedBooks(0);
  }, [selectedLoanId, loans]);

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

  const toggleBookCode = (code: string) => {
    setSelectedBookCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const handleReturn = async () => {
    if (!selectedLoanId || selectedBookCodes.length === 0) {
      showToast('Vui lòng chọn ít nhất 1 cuốn sách cần trả', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const isPartial = selectedBookCodes.length < unreturnedItems.length;
      const res = isPartial
        ? await api.returnLoanItems(selectedLoanId, {
            bookCodes: selectedBookCodes,
            damagedBooks,
            autoCreateFine: true,
          })
        : await api.updateLoan(selectedLoanId, {
            status: 'Đã trả',
            damagedBooks,
            autoCreateFine: true,
          });

      showToast(
        res.generatedFine
          ? `Đã trả ${selectedBookCodes.length} cuốn & lập phiếu phạt ${res.generatedFine.amount.toLocaleString('vi-VN')}đ`
          : isPartial
            ? `Đã trả từng phần ${selectedBookCodes.length} cuốn sách thành công!`
            : 'Đã xác nhận trả toàn bộ phiếu mượn thành công!',
        'success',
      );
      if (res.waitingReservationsCount && res.waitingReservationsCount > 0) {
        showToast(
          `Có ${res.waitingReservationsCount} phiếu đặt trước đang chờ cuốn sách vừa trả! Kiểm tra mục Đặt trước.`,
          'info',
        );
      }
      setDamagedBooks(0);
      await loadActiveLoans();
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể xử lý trả sách'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Trả sách & Tính phạt tự động"
      subtitle="Hỗ trợ trả từng cuốn sách riêng lẻ (UC-05) và tự động tính phí trễ hạn/hư hỏng qua Strategy Pattern"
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
                placeholder="Tìm mã phiếu, tên độc giả, mã sách..."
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
              Chọn sách trả & Dự tính phạt
            </h3>
          </div>

          {!selectedLoan ? (
            <p className="text-sm text-slate-400">
              Chọn một phiếu mượn bên trái để xử lý trả sách.
            </p>
          ) : (
            <>
              {/* Individual Book Return Selector (UC-05 / 5.6.6) */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-700">
                  Sách chưa trả ({selectedBookCodes.length}/{unreturnedItems.length}{' '}
                  cuốn được chọn):
                </p>
                <div className="space-y-1.5">
                  {unreturnedItems.map((item) => {
                    const checked = selectedBookCodes.includes(item.code);
                    return (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => toggleBookCode(item.code)}
                        className={`w-full text-left p-2.5 rounded-xl border text-xs flex items-center gap-2.5 transition ${
                          checked
                            ? 'border-blue-400 bg-blue-50/60'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-blue-600 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <span className="font-mono font-bold text-slate-700">
                            {item.code}
                          </span>{' '}
                          <span className="text-slate-900">{item.title}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Số sách bị hư hỏng trong đợt trả này (50.000đ/cuốn)
                </label>
                <input
                  type="number"
                  min={0}
                  max={selectedBookCodes.length}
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
                    <span className="text-slate-500">Số ngày tính phạt:</span>
                    <span className="font-semibold">{preview.billableDays} ngày</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Phí hư hỏng:</span>
                    <span className="font-semibold">
                      {preview.damageFee.toLocaleString('vi-VN')} đ
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                    <span className="font-bold text-slate-900">Dự tính phạt:</span>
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
                disabled={submitting || selectedBookCodes.length === 0}
                onClick={handleReturn}
                className="btn-primary w-full py-3"
              >
                <RotateCcw className="w-4 h-4" />
                {submitting
                  ? 'Đang xử lý...'
                  : selectedBookCodes.length < unreturnedItems.length
                    ? `Trả ${selectedBookCodes.length} cuốn đã chọn`
                    : 'Xác nhận trả toàn bộ phiếu'}
              </button>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
