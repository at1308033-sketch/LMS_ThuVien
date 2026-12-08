'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Printer,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { ConfirmModal } from '@/components/ConfirmModal';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { FineCalculationResult, Loan } from '@/types/lms';

export default function LoanDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { showToast } = useToast();
  const id = decodeURIComponent(params.id);
  const [loan, setLoan] = useState<Loan | null>(null);
  const [finePreview, setFinePreview] = useState<FineCalculationResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);

  const loadLoan = async () => {
    setLoading(true);
    try {
      const data = await api.getLoanById(id);
      setLoan(data);
      if (data.status !== 'Đã trả') {
        api.previewLoanFine(id, 0).then(setFinePreview).catch(() => {});
      } else {
        setFinePreview(null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLoan();
  }, [id]);

  const handleQuickReturn = async () => {
    if (!loan) return;
    setBusy(true);
    try {
      const res = await api.updateLoan(loan.id, {
        status: 'Đã trả',
        autoCreateFine: true,
      });
      showToast(
        res.generatedFine
          ? `Đã trả sách & phát sinh phạt ${res.generatedFine.amount.toLocaleString('vi-VN')}đ`
          : 'Đã trả sách thành công!',
        'success',
      );
      if (res.waitingReservationsCount && res.waitingReservationsCount > 0) {
        showToast(
          `Lưu ý: Có ${res.waitingReservationsCount} bạn đọc đang chờ nhận sách vừa trả!`,
          'info',
        );
      }
      setReturnModalOpen(false);
      await loadLoan();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelLoan = async () => {
    if (!loan) return;
    setBusy(true);
    try {
      const res = await api.cancelLoan(loan.id);
      showToast(res.message, 'success');
      router.push('/loans');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
      setCancelModalOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickRenew = async () => {
    if (!loan) return;
    const nextDue = new Date(new Date(loan.due).getTime() + 7 * 86400000)
      .toISOString()
      .slice(0, 10);
    setBusy(true);
    try {
      await api.updateLoan(loan.id, { due: nextDue });
      showToast(`Đã gia hạn phiếu ${loan.id} đến ${nextDue}`, 'success');
      await loadLoan();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handlePayFine = async (fineId: string) => {
    try {
      await api.markFinePaid(fineId);
      showToast(`Đã thu tiền phạt ${fineId}`, 'success');
      await loadLoan();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppShell
      title="Chi tiết phiếu mượn & Biên lai"
      subtitle={`Mã phiếu: ${id}`}
      actions={
        <div className="flex items-center gap-2 print:hidden">
          {loan && (
            <button
              type="button"
              onClick={() => window.print()}
              className="btn-secondary"
            >
              <Printer className="w-4 h-4" /> In biên lai
            </button>
          )}
          <Link href="/loans" className="btn-secondary">
            <ArrowLeft className="w-4 h-4" /> Quay lại
          </Link>
        </div>
      }
    >
      {loading ? (
        <div className="card-surface p-8 text-center text-slate-400">Đang tải...</div>
      ) : !loan ? (
        <div className="card-surface p-8 text-center text-slate-500">
          Không tìm thấy phiếu mượn {id}.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Print-only Library Receipt Header */}
          <div className="hidden print:block text-center border-b border-slate-300 pb-4 mb-4">
            <h1 className="text-xl font-bold uppercase">
              THƯ VIỆN TRƯỜNG — BIÊN LAI PHIẾU MƯỢN SÁCH
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Mã phiếu: {loan.id} • Ngày in: {new Date().toLocaleString('vi-VN')}
            </p>
          </div>

          <div className="card-surface p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-xs font-bold text-blue-600">{loan.id}</p>
                <Link
                  href={`/readers/${encodeURIComponent(loan.readerId)}`}
                  className="text-xl font-bold text-slate-900 hover:text-blue-600"
                >
                  {loan.readerName}
                </Link>
                {loan.readerType && (
                  <span className="ml-2 text-xs text-slate-500">
                    ({loan.readerType})
                  </span>
                )}
              </div>
              <StatusBadge status={loan.status} />
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
              <div className="p-3.5 rounded-xl bg-slate-50">
                <p className="text-xs text-slate-500">Ngày mượn</p>
                <p className="font-semibold text-slate-900">{loan.date}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50">
                <p className="text-xs text-slate-500">Hạn trả</p>
                <p className="font-semibold text-slate-900">{loan.due}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50">
                <p className="text-xs text-slate-500">Ngày trả thực tế</p>
                <p className="font-semibold text-slate-900">
                  {loan.returnDate || 'Chưa trả'}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50">
                <p className="text-xs text-slate-500">Số lần gia hạn</p>
                <p className="font-semibold text-slate-900">{loan.renewCount}</p>
              </div>
            </div>

            {loan.notes && (
              <p className="text-xs text-slate-600 bg-slate-50 px-3.5 py-2.5 rounded-xl">
                <strong>Ghi chú:</strong> {loan.notes}
              </p>
            )}

            {loan.status !== 'Đã trả' && (
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3 print:hidden">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setReturnModalOpen(true)}
                  className="btn-primary"
                >
                  <RotateCcw className="w-4 h-4" /> Trả sách ngay
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleQuickRenew}
                  className="btn-secondary"
                >
                  <CalendarClock className="w-4 h-4" /> Gia hạn +7 ngày
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setCancelModalOpen(true)}
                  className="btn-danger"
                  title="Chỉ cho phép hủy trong vòng 10 phút đầu sau khi lập phiếu (RQ-15)"
                >
                  <Trash2 className="w-4 h-4" /> Hủy phiếu (≤10p)
                </button>
                {finePreview && finePreview.amount > 0 && (
                  <span className="text-xs font-semibold text-rose-600 ml-auto">
                    Dự tính phạt trễ hạn: {finePreview.amount.toLocaleString('vi-VN')} đ
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 card-surface p-6 space-y-3">
              <h3 className="text-base font-bold text-slate-900">
                Danh sách sách trong phiếu (
                {loan.bookDetails?.length ?? loan.books.length})
              </h3>
              <div className="space-y-2.5">
                {(loan.bookDetails || []).map((b) => (
                  <Link
                    key={b.code}
                    href={`/catalog/${encodeURIComponent(b.code)}`}
                    className="flex items-center gap-3.5 p-3 rounded-xl border border-slate-200 hover:border-blue-300 transition"
                  >
                    <div className="w-10 h-12 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0 print:hidden">
                      {b.cover ? (
                        <img
                          src={b.cover}
                          alt={b.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <BookOpen className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                    <div>
                      <p className="font-mono text-xs text-slate-500">{b.code}</p>
                      <p className="text-sm font-semibold text-slate-900">
                        {b.title}
                      </p>
                      <p className="text-xs text-slate-500">{b.author}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 card-surface p-6 space-y-3">
              <h3 className="text-base font-bold text-slate-900">
                Khoản phạt liên quan ({loan.fines?.length ?? 0})
              </h3>
              {!loan.fines || loan.fines.length === 0 ? (
                <p className="text-sm text-slate-400 py-4">
                  Không có khoản phạt nào phát sinh cho phiếu này.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {loan.fines.map((f) => (
                    <div
                      key={f.id}
                      className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {f.amount.toLocaleString('vi-VN')} đ
                        </p>
                        <p className="text-xs text-slate-600">{f.reason}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={f.status} />
                        {f.status === 'Chưa thu' && (
                          <button
                            type="button"
                            onClick={() => handlePayFine(f.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 print:hidden"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Thu tiền
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Print-only signature block */}
          <div className="hidden print:grid grid-cols-2 gap-8 pt-10 text-center text-sm">
            <div>
              <p className="font-bold">Độc giả mượn sách</p>
              <p className="text-xs text-slate-500 mt-1">(Ký và ghi rõ họ tên)</p>
              <p className="mt-14 font-semibold">{loan.readerName}</p>
            </div>
            <div>
              <p className="font-bold">Thủ thư xác nhận</p>
              <p className="text-xs text-slate-500 mt-1">(Ký và đóng dấu)</p>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={returnModalOpen}
        title={`Xác nhận trả sách cho phiếu ${loan?.id ?? ''}?`}
        description={
          finePreview && finePreview.amount > 0
            ? `Phiếu đang quá hạn và sẽ tự động sinh khoản phạt ${finePreview.amount.toLocaleString('vi-VN')}đ (${finePreview.reason}).`
            : 'Toàn bộ sách trong phiếu sẽ được trả về trạng thái Sẵn sàng.'
        }
        confirmLabel="Xác nhận trả sách"
        variant="primary"
        loading={busy}
        onConfirm={handleQuickReturn}
        onCancel={() => setReturnModalOpen(false)}
      />

      <ConfirmModal
        open={cancelModalOpen}
        title={`Hủy phiếu mượn ${loan?.id ?? ''}?`}
        description="Theo nghiệp vụ RQ-15, chỉ cho phép hủy phiếu trong vòng 10 phút đầu sau khi tạo để sửa thao tác nhầm. Toàn bộ sách sẽ trở về trạng thái Sẵn sàng."
        confirmLabel="Xác nhận hủy phiếu"
        variant="danger"
        loading={busy}
        onConfirm={handleCancelLoan}
        onCancel={() => setCancelModalOpen(false)}
      />
    </AppShell>
  );
}
