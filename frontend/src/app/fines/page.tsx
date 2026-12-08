'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, CheckCircle2, Calculator, Search, Trash2, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { ConfirmModal } from '@/components/ConfirmModal';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { Fine, FineCalculationResult, Reader } from '@/types/lms';

export default function FinesPage() {
  const { showToast } = useToast();
  const [fines, setFines] = useState<Fine[]>([]);
  const [readers, setReaders] = useState<Reader[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('Tất cả');
  const [q, setQ] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Fine | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Manual create form
  const [form, setForm] = useState({
    readerId: '',
    amount: 10000,
    reason: '',
  });

  // Strategy Pattern interactive calculator
  const [calcInput, setCalcInput] = useState({
    readerType: 'Sinh viên',
    overdueDays: 5,
    bookCount: 1,
    damagedBooks: 0,
  });
  const [calcResult, setCalcResult] = useState<FineCalculationResult | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [f, r] = await Promise.all([api.getFines(), api.getReaders()]);
      setFines(f);
      setReaders(r);
      if (r.length > 0 && !form.readerId) {
        setForm((prev) => ({ ...prev, readerId: r[0].id }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return fines.filter((f) => {
      const matchStatus =
        statusFilter === 'Tất cả' || f.status === statusFilter;
      const matchQ =
        !query ||
        f.id.toLowerCase().includes(query) ||
        f.readerName.toLowerCase().includes(query) ||
        (f.loanId || '').toLowerCase().includes(query) ||
        f.reason.toLowerCase().includes(query);
      return matchStatus && matchQ;
    });
  }, [fines, statusFilter, q]);

  const runStrategyCalc = async () => {
    try {
      const res = await api.calculateFine(calcInput);
      setCalcResult(res);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleMarkPaid = async (id: string) => {
    try {
      await api.markFinePaid(id);
      showToast(`Đã xác nhận thu tiền phạt ${id}`, 'success');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const confirmDeleteFine = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteFine(deleteTarget.id);
      showToast(`Đã hủy khoản phạt ${deleteTarget.id}`, 'success');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleCreateFine = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createFine({
        readerId: form.readerId,
        amount: Number(form.amount),
        reason: form.reason,
      });
      showToast('Đã lập khoản phạt mới', 'success');
      setModalOpen(false);
      setForm({ readerId: readers[0]?.id || '', amount: 10000, reason: '' });
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const totalUnpaid = fines
    .filter((f) => f.status === 'Chưa thu')
    .reduce((acc, f) => acc + f.amount, 0);
  const totalPaid = fines
    .filter((f) => f.status === 'Đã thu')
    .reduce((acc, f) => acc + f.amount, 0);

  return (
    <AppShell
      title="Quản lý tiền phạt"
      subtitle="Quản lý khoản phạt trễ hạn, hư hỏng và công cụ tính phạt theo Strategy Pattern"
      actions={
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="btn-primary"
        >
          <Plus className="w-4 h-4" /> Tạo khoản phạt
        </button>
      }
    >
      <div className="space-y-6">
        {/* Summary + Strategy Calculator */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 grid sm:grid-cols-2 lg:grid-cols-1 gap-4">
            <div className="card-surface p-5">
              <p className="text-xs font-bold uppercase text-slate-500">
                Tổng phạt chưa thu
              </p>
              <p className="text-2xl font-bold text-rose-600 mt-1">
                {totalUnpaid.toLocaleString('vi-VN')} đ
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs font-bold uppercase text-slate-500">
                Tổng phạt đã thu
              </p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">
                {totalPaid.toLocaleString('vi-VN')} đ
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 card-surface p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Calculator className="w-4 h-4 text-blue-600" />
                Bộ tính thử tiền phạt (Strategy Pattern Demo)
              </h3>
              <button
                type="button"
                onClick={runStrategyCalc}
                className="btn-primary text-xs py-1.5 px-3"
              >
                Tính ngay
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Nhóm độc giả
                </label>
                <select
                  value={calcInput.readerType}
                  onChange={(e) =>
                    setCalcInput({ ...calcInput, readerType: e.target.value })
                  }
                  className="input-field py-2 text-xs"
                >
                  <option value="Sinh viên">Sinh viên</option>
                  <option value="Giảng viên">Giảng viên</option>
                  <option value="Độc giả tự do">Độc giả tự do</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Số ngày trễ
                </label>
                <input
                  type="number"
                  min={0}
                  value={calcInput.overdueDays}
                  onChange={(e) =>
                    setCalcInput({
                      ...calcInput,
                      overdueDays: Number(e.target.value),
                    })
                  }
                  className="input-field py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Số cuốn
                </label>
                <input
                  type="number"
                  min={1}
                  value={calcInput.bookCount}
                  onChange={(e) =>
                    setCalcInput({
                      ...calcInput,
                      bookCount: Number(e.target.value),
                    })
                  }
                  className="input-field py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Sách hư hỏng
                </label>
                <input
                  type="number"
                  min={0}
                  value={calcInput.damagedBooks}
                  onChange={(e) =>
                    setCalcInput({
                      ...calcInput,
                      damagedBooks: Number(e.target.value),
                    })
                  }
                  className="input-field py-2 text-xs"
                />
              </div>
            </div>
            {calcResult && (
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-blue-900">{calcResult.reason}</span>
                <span className="font-bold text-base text-blue-700">
                  {calcResult.amount.toLocaleString('vi-VN')} đ
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Filter bar */}
        <div className="card-surface p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm theo mã phạt, độc giả, mã phiếu mượn, lý do..."
              className="input-field pl-11"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field sm:w-44"
          >
            <option value="Tất cả">Tất cả trạng thái</option>
            <option value="Chưa thu">Chưa thu</option>
            <option value="Đã thu">Đã thu</option>
          </select>
        </div>

        {/* Table */}
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Mã phạt</th>
                  <th className="px-5 py-3.5">Độc giả</th>
                  <th className="px-5 py-3.5">Lý do</th>
                  <th className="px-5 py-3.5">Số tiền</th>
                  <th className="px-5 py-3.5">Trạng thái</th>
                  <th className="px-5 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                      Đang tải...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                      Không có khoản phạt phù hợp.
                    </td>
                  </tr>
                ) : (
                  filtered.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-slate-700">
                        {f.id}
                        {f.loanId && (
                          <Link
                            href={`/loans/${encodeURIComponent(f.loanId)}`}
                            className="block text-[11px] font-normal text-blue-600 hover:underline"
                          >
                            Phiếu: {f.loanId}
                          </Link>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        <Link
                          href={`/readers/${encodeURIComponent(f.readerId)}`}
                          className="hover:text-blue-600"
                        >
                          {f.readerName}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 max-w-xs">
                        {f.reason}
                      </td>
                      <td className="px-5 py-3.5 font-bold text-slate-900">
                        {f.amount.toLocaleString('vi-VN')} đ
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={f.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          {f.status === 'Chưa thu' && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleMarkPaid(f.id)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Đã thu
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(f)}
                                className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                                title="Hủy / Miễn phạt"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Tạo khoản phạt thủ công
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateFine} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Độc giả *
                </label>
                <select
                  required
                  value={form.readerId}
                  onChange={(e) => setForm({ ...form, readerId: e.target.value })}
                  className="input-field"
                >
                  {readers.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.id} - {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Số tiền phạt (VNĐ) *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={form.amount}
                  onChange={(e) =>
                    setForm({ ...form, amount: Number(e.target.value) })
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Lý do phạt *
                </label>
                <textarea
                  required
                  rows={3}
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  className="input-field"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary"
                >
                  Hủy
                </button>
                <button type="submit" className="btn-primary">
                  Tạo khoản phạt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmModal
        open={!!deleteTarget}
        title={`Hủy / Miễn khoản phạt ${deleteTarget?.id ?? ''}?`}
        description={`Xác nhận miễn khoản phạt ${(deleteTarget?.amount ?? 0).toLocaleString('vi-VN')}đ của độc giả ${deleteTarget?.readerName ?? ''}. Hành động này sẽ được ghi vào Nhật ký hệ thống.`}
        confirmLabel="Xác nhận hủy"
        variant="danger"
        loading={deleting}
        onConfirm={confirmDeleteFine}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
