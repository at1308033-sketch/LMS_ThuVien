'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BellRing,
  BookCheck,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { ConfirmModal } from '@/components/ConfirmModal';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { Reservation } from '@/types/lms';

export default function ReservationsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('Tất cả');
  const [q, setQ] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'primary' | 'danger';
    action: () => Promise<void>;
  } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      setItems(await api.getReservations());
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể tải danh sách đặt trước'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return items.filter((r) => {
      const matchStatus =
        statusFilter === 'Tất cả' || r.status === statusFilter;
      const matchQ =
        !query ||
        r.id.toLowerCase().includes(query) ||
        r.bookCode.toLowerCase().includes(query) ||
        (r.bookTitle || '').toLowerCase().includes(query) ||
        r.readerName.toLowerCase().includes(query) ||
        r.email.toLowerCase().includes(query);
      return matchStatus && matchQ;
    });
  }, [items, statusFilter, q]);

  const handleStatus = async (id: string, status: string, successMsg: string) => {
    setBusyId(id);
    try {
      await api.updateReservationStatus(id, status);
      showToast(successMsg, 'success');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleFulfill = (r: Reservation) => {
    setConfirmState({
      title: `Chuyển đặt trước ${r.id} thành phiếu mượn?`,
      description: `Hệ thống sẽ lập phiếu mượn cho độc giả ${r.readerName} với cuốn sách ${r.bookCode} và chuyển trạng thái sách sang Đang mượn.`,
      confirmLabel: 'Lập phiếu mượn',
      variant: 'primary',
      action: async () => {
        setBusyId(r.id);
        try {
          const res = await api.fulfillReservation(r.id);
          showToast(res.message, 'success');
          await loadData();
        } catch (err) {
          showToast(
            getErrorMessage(err, 'Không thể chuyển thành phiếu mượn'),
            'error',
          );
        } finally {
          setBusyId(null);
        }
      },
    });
  };

  const handleDelete = (id: string) => {
    setConfirmState({
      title: `Xóa phiếu đặt trước ${id}?`,
      description: 'Bản ghi đặt trước này sẽ bị xóa vĩnh viễn khỏi hệ thống.',
      confirmLabel: 'Xóa',
      variant: 'danger',
      action: async () => {
        setBusyId(id);
        try {
          await api.deleteReservation(id);
          showToast('Đã xóa phiếu đặt trước', 'success');
          await loadData();
        } catch (err) {
          showToast(getErrorMessage(err), 'error');
        } finally {
          setBusyId(null);
        }
      },
    });
  };

  return (
    <AppShell
      title="Quản lý đặt trước sách"
      subtitle="Theo dõi hàng chờ đặt trước, gửi thông báo nhận sách (Strategy) và chuyển trực tiếp thành phiếu mượn"
      actions={
        <Link href="/catalog" className="btn-primary">
          Chọn sách đặt trước
        </Link>
      }
    >
      <div className="space-y-5">
        <div className="card-surface p-4 flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm theo mã đặt, mã sách, tên độc giả, email..."
              className="input-field pl-11"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field md:w-48"
          >
            <option value="Tất cả">Tất cả trạng thái</option>
            <option value="Chờ nhận">Chờ nhận</option>
            <option value="Đã thông báo">Đã thông báo</option>
            <option value="Đã nhận sách">Đã nhận sách</option>
            <option value="Đã hủy">Đã hủy</option>
          </select>
        </div>

        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Mã đặt / Ngày</th>
                  <th className="px-5 py-3.5">Tài liệu</th>
                  <th className="px-5 py-3.5">Người đặt</th>
                  <th className="px-5 py-3.5">Trạng thái</th>
                  <th className="px-5 py-3.5 text-right">Nghiệp vụ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                      Đang tải...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                      Chưa có phiếu đặt trước nào.
                    </td>
                  </tr>
                ) : (
                  filtered.map((r) => {
                    const isOpen =
                      r.status === 'Chờ nhận' || r.status === 'Đã thông báo';
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <p className="font-mono text-xs font-bold text-blue-600">
                            {r.id}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {new Date(r.date).toLocaleString('vi-VN')}
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <Link
                            href={`/catalog/${encodeURIComponent(r.bookCode)}`}
                            className="font-semibold text-slate-900 hover:text-blue-600 line-clamp-1"
                          >
                            {r.bookTitle || r.bookCode}
                          </Link>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="font-mono text-xs text-slate-500">
                              {r.bookCode}
                            </span>
                            {r.bookStatus && <StatusBadge status={r.bookStatus} />}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-800">
                            {r.readerName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {r.email} {r.phone ? `• ${r.phone}` : ''}
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            {r.status === 'Chờ nhận' && (
                              <button
                                type="button"
                                disabled={busyId === r.id}
                                onClick={() =>
                                  handleStatus(
                                    r.id,
                                    'Đã thông báo',
                                    `Đã gửi thông báo đến nhận sách cho ${r.readerName}`,
                                  )
                                }
                                className="p-2 rounded-lg text-blue-600 hover:bg-blue-50"
                                title="Gửi thông báo đến nhận sách"
                              >
                                <BellRing className="w-4 h-4" />
                              </button>
                            )}
                            {isOpen && (
                              <>
                                <button
                                  type="button"
                                  disabled={busyId === r.id}
                                  onClick={() => handleFulfill(r)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                                  title="Chuyển thành phiếu mượn"
                                >
                                  <BookCheck className="w-3.5 h-3.5" /> Lập phiếu mượn
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === r.id}
                                  onClick={() =>
                                    handleStatus(
                                      r.id,
                                      'Đã hủy',
                                      `Đã hủy phiếu đặt ${r.id}`,
                                    )
                                  }
                                  className="p-2 rounded-lg text-amber-600 hover:bg-amber-50"
                                  title="Hủy đặt trước"
                                >
                                  <XCircle className="w-4 h-4" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() => handleDelete(r.id)}
                              className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                              title="Xóa bản ghi"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={!!confirmState}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        variant={confirmState?.variant}
        loading={!!busyId}
        onConfirm={async () => {
          if (!confirmState) return;
          await confirmState.action();
          setConfirmState(null);
        }}
        onCancel={() => setConfirmState(null)}
      />
    </AppShell>
  );
}
