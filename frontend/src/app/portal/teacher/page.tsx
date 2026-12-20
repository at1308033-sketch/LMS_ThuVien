'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCw, Search, XCircle } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { BorrowRequestRecord, BorrowTransactionRecord } from '@/types/lms';

export default function TeacherPortalPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [requests, setRequests] = useState<BorrowRequestRecord[]>([]);
  const [transactions, setTransactions] = useState<BorrowTransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);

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
      showToast('Đã hủy yêu cầu mượn sách', 'success');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleRequestRenewal = async (id: string) => {
    try {
      await api.requestRenewal(id);
      showToast('Đã gửi đề nghị gia hạn tới thủ thư', 'success');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppShell
      title={`Cổng Thư viện Giáo viên`}
      subtitle={`${user?.fullName ?? ''} · ${user?.department ?? 'Giáo viên'} · Thẻ ${user?.cardNumber ?? ''}`}
      actions={
        <Link href="/search" className="btn-primary">
          <Search className="w-4 h-4" /> Tra cứu học liệu &amp; Đặt mượn
        </Link>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card-surface p-5">
            <p className="text-xs font-semibold text-slate-500">Học liệu đang mượn</p>
            <p className="text-2xl font-bold text-blue-700 mt-1">
              {transactions.filter((t) => t.status === 'BORROWED' || t.status === 'OVERDUE').length}
            </p>
          </div>
          <div className="card-surface p-5">
            <p className="text-xs font-semibold text-slate-500">Phiếu chờ duyệt / giữ sách</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">
              {requests.filter((r) => r.status === 'PENDING' || r.status === 'APPROVED').length}
            </p>
          </div>
          <div className="card-surface p-5">
            <p className="text-xs font-semibold text-slate-500">Quá hạn cần hoàn trả</p>
            <p className="text-2xl font-bold text-rose-600 mt-1">
              {transactions.filter((t) => t.status === 'OVERDUE').length}
            </p>
          </div>
        </div>

        <section className="card-surface p-5 space-y-4">
          <h2 className="font-bold text-slate-900">Phiếu mượn &amp; Gia hạn học liệu</h2>
          {loading ? (
            <p className="text-sm text-slate-500">Đang tải...</p>
          ) : transactions.length === 0 ? (
            <p className="text-sm text-slate-500">Chưa có giao dịch mượn trả nào.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 pr-4">Mã giao dịch</th>
                    <th className="py-2.5 pr-4">Sách &amp; Mã bản sao</th>
                    <th className="py-2.5 pr-4">Hạn trả</th>
                    <th className="py-2.5 pr-4">Trạng thái</th>
                    <th className="py-2.5">Gia hạn</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-3 pr-4 font-mono text-xs font-semibold">{tx.transactionCode}</td>
                      <td className="py-3 pr-4">
                        {tx.items.map((i) => `${i.bookCopy.book.title} (${i.bookCopy.copyCode})`).join(', ')}
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        {new Date(tx.dueDate).toLocaleDateString('vi-VN')}
                      </td>
                      <td className="py-3 pr-4 space-x-1">
                        <StatusBadge status={tx.status} />
                        {tx.renewalRequestStatus !== 'NONE' && (
                          <StatusBadge status={tx.renewalRequestStatus} />
                        )}
                      </td>
                      <td className="py-3">
                        {tx.status === 'BORROWED' &&
                          tx.renewalRequestStatus !== 'PENDING' &&
                          tx.renewCount < tx.policy.maxRenewals && (
                            <button
                              type="button"
                              onClick={() => handleRequestRenewal(tx.id)}
                              className="btn-secondary !py-1.5 !px-2.5 text-xs"
                            >
                              <RefreshCw className="w-3.5 h-3.5" /> Yêu cầu gia hạn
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
                    <th className="py-2.5 pr-4">Bản sao giữ</th>
                    <th className="py-2.5 pr-4">Trạng thái</th>
                    <th className="py-2.5">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requests.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 pr-4 font-mono text-xs">{r.requestCode}</td>
                      <td className="py-3 pr-4">{r.items.map((i) => i.book.title).join(', ')}</td>
                      <td className="py-3 pr-4 font-mono text-xs">
                        {r.items.map((i) => i.assignedCopy?.copyCode ?? '-').join(', ')}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="py-3">
                        {r.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => handleCancelRequest(r.id)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Hủy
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
