'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, Clock, RefreshCw, Search, XCircle } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { BorrowRequestRecord, BorrowTransactionRecord } from '@/types/lms';

export default function StudentPortalPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [requests, setRequests] = useState<BorrowRequestRecord[]>([]);
  const [transactions, setTransactions] = useState<BorrowTransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const isPrimary = user?.educationLevel === 'PRIMARY';

  const loadData = async () => {
    setLoading(true);
    try {
      const [reqs, txs] = await Promise.all([
        api.getMyRequests(),
        api.getMyTransactions(),
      ]);
      setRequests(reqs);
      setTransactions(txs);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCancelRequest = async (id: string) => {
    try {
      await api.cancelMyRequest(id);
      showToast('Đã hủy yêu cầu mượn sách.', 'success');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleRequestRenewal = async (txId: string) => {
    try {
      await api.requestRenewal(txId);
      showToast('Đã gửi yêu cầu gia hạn. Vui lòng chờ thủ thư duyệt!', 'success');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const activeLoans = transactions.filter(
    (t) => t.status === 'BORROWED' || t.status === 'OVERDUE',
  );
  const overdueLoans = transactions.filter((t) => t.status === 'OVERDUE');

  return (
    <AppShell
      title={
        isPrimary
          ? `Góc đọc sách của bé ${user?.fullName ?? ''}`
          : `Cổng Thư viện Học sinh (${user?.className ?? ''})`
      }
      subtitle={
        isPrimary
          ? `Lớp ${user?.className ?? ''} · Thẻ ${user?.cardNumber ?? ''}`
          : `Lớp ${user?.className ?? ''} · Năm học ${user?.academicYearName ?? ''} · Thẻ ${user?.cardNumber ?? ''}`
      }
      actions={
        <Link href="/search" className="btn-primary">
          <Search className="w-4 h-4" /> Tìm &amp; Mượn sách
        </Link>
      }
    >
      <div className="space-y-6">
        {overdueLoans.length > 0 && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
            Có {overdueLoans.length} phiếu mượn đã quá hạn trả! Vui lòng hoàn trả sách tại quầy thư viện để tiếp tục mượn sách mới.
          </div>
        )}

        {/* KPI Cards adapted for Primary vs Secondary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className={`card-surface p-5 ${isPrimary ? 'bg-sky-50 border-sky-200' : ''}`}>
            <p className="text-xs font-semibold text-slate-500">Sách đang mượn</p>
            <p className="text-3xl font-bold text-blue-700 mt-1">{activeLoans.length}</p>
          </div>
          <div className={`card-surface p-5 ${isPrimary ? 'bg-amber-50 border-amber-200' : ''}`}>
            <p className="text-xs font-semibold text-slate-500">Yêu cầu đang chờ / giữ chỗ</p>
            <p className="text-3xl font-bold text-amber-600 mt-1">
              {requests.filter((r) => r.status === 'PENDING' || r.status === 'APPROVED').length}
            </p>
          </div>
          <div className={`card-surface p-5 ${isPrimary ? 'bg-emerald-50 border-emerald-200' : ''}`}>
            <p className="text-xs font-semibold text-slate-500">Tổng lượt đã hoàn thành</p>
            <p className="text-3xl font-bold text-emerald-700 mt-1">
              {transactions.filter((t) => t.status === 'RETURNED').length}
            </p>
          </div>
        </div>

        {/* Active Borrow Transactions */}
        <section className="card-surface p-5 space-y-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-600" />
            <h2 className="font-bold text-slate-900">
              {isPrimary ? 'Sách em đang giữ & hạn trả' : 'Phiếu mượn đang hoạt động & Lịch sử'}
            </h2>
          </div>

          {loading ? (
            <p className="text-sm text-slate-500">Đang tải dữ liệu...</p>
          ) : transactions.length === 0 ? (
            <p className="text-sm text-slate-500">Bạn chưa có giao dịch mượn sách nào.</p>
          ) : (
            <div className="space-y-3">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-700">
                        {tx.transactionCode}
                      </span>
                      <StatusBadge status={tx.status} />
                      {tx.renewalRequestStatus !== 'NONE' && (
                        <StatusBadge status={tx.renewalRequestStatus} />
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      {tx.items
                        .map((i) => `${i.bookCopy.book.title} (${i.bookCopy.copyCode})`)
                        .join(', ')}
                    </p>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Ngày mượn: {new Date(tx.borrowDate).toLocaleDateString('vi-VN')} · Hạn trả:{' '}
                      <strong>{new Date(tx.dueDate).toLocaleDateString('vi-VN')}</strong> · Đã gia hạn: {tx.renewCount}/{tx.policy.maxRenewals}
                    </p>
                  </div>

                  {tx.status === 'BORROWED' &&
                    tx.renewalRequestStatus !== 'PENDING' &&
                    tx.renewCount < tx.policy.maxRenewals && (
                      <button
                        type="button"
                        onClick={() => handleRequestRenewal(tx.id)}
                        className="btn-secondary text-xs shrink-0"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Xin gia hạn thêm
                      </button>
                    )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Borrow Requests */}
        <section className="card-surface p-5 space-y-4">
          <h2 className="font-bold text-slate-900">Yêu cầu mượn sách đã gửi</h2>
          {requests.length === 0 ? (
            <p className="text-sm text-slate-500">Chưa có yêu cầu đặt mượn nào.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 pr-4">Mã phiếu</th>
                    <th className="py-2.5 pr-4">Đầu sách</th>
                    <th className="py-2.5 pr-4">Bản sao giữ chỗ</th>
                    <th className="py-2.5 pr-4">Trạng thái</th>
                    <th className="py-2.5">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requests.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 pr-4 font-mono text-xs font-semibold">
                        {r.requestCode}
                      </td>
                      <td className="py-3 pr-4">
                        {r.items.map((i) => i.book.title).join(', ')}
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs">
                        {r.items
                          .map((i) => i.assignedCopy?.copyCode ?? 'Chờ xếp')
                          .join(', ')}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={r.status} />
                        {r.rejectionReason && (
                          <p className="text-xs text-rose-600 mt-1">{r.rejectionReason}</p>
                        )}
                      </td>
                      <td className="py-3">
                        {r.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => handleCancelRequest(r.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Hủy yêu cầu
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
