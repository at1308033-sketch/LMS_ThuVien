'use client';

import React, { useEffect, useState } from 'react';
import { Check, Handshake, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { BorrowRequestRecord } from '@/types/lms';

export default function BorrowRequestsQueuePage() {
  const { showToast } = useToast();
  const [requests, setRequests] = useState<BorrowRequestRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [rejectTarget, setRejectTarget] = useState<BorrowRequestRecord | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const list = await api.getAllRequests(statusFilter || undefined);
      setRequests(list);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const handleApprove = async (id: string) => {
    try {
      await api.reviewRequest(id, 'APPROVE');
      showToast('Đã duyệt yêu cầu và giữ chỗ bản sao tự động!', 'success');
      await load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      await api.reviewRequest(rejectTarget.id, 'REJECT', rejectionReason);
      showToast('Đã từ chối yêu cầu mượn sách.', 'success');
      setRejectTarget(null);
      setRejectionReason('');
      await load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleCheckoutFromRequest = async (id: string) => {
    try {
      const tx = await api.checkout({ borrowRequestId: id });
      showToast(`Đã giao sách tạo phiếu ${tx.transactionCode}!`, 'success');
      await load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppShell
      title="Duyệt Yêu cầu Mượn sách"
      subtitle="Kiểm tra hạn mức, tự động khóa bản sao Available sang Reserved và giao sách khi bạn đọc đến quầy"
      requiredPermissions={['borrow-request:review']}
      actions={
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field !w-auto"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="PENDING">PENDING (Chờ duyệt)</option>
          <option value="APPROVED">APPROVED (Đã duyệt / Giữ chỗ)</option>
          <option value="REJECTED">REJECTED (Từ chối)</option>
          <option value="CANCELLED">CANCELLED (Đã hủy)</option>
        </select>
      }
    >
      <div className="card-surface overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">Đang tải hàng chờ yêu cầu...</p>
        ) : requests.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">Không có yêu cầu phù hợp.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Mã phiếu</th>
                  <th className="py-3 px-4">Người mượn &amp; Lớp</th>
                  <th className="py-3 px-4">Đầu sách &amp; Bản sao giữ</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4">Thao tác Thủ thư</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((r) => {
                  const classInfo = r.requester.studentProfile
                    ? `HS Lớp ${r.requester.studentProfile.schoolClass.name} (${r.requester.studentProfile.libraryCardNumber})`
                    : r.requester.teacherProfile
                      ? `GV ${r.requester.teacherProfile.department ?? ''} (${r.requester.teacherProfile.libraryCardNumber})`
                      : r.requester.email;
                  return (
                    <tr key={r.id}>
                      <td className="py-3 px-4 font-mono text-xs font-bold">{r.requestCode}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{r.requester.fullName}</p>
                        <p className="text-xs text-slate-500">{classInfo}</p>
                      </td>
                      <td className="py-3 px-4 text-xs space-y-1">
                        {r.items.map((item) => (
                          <div key={item.id}>
                            <span className="font-medium">{item.book.title}</span>
                            {item.assignedCopy && (
                              <span className="ml-1.5 font-mono text-emerald-700 font-semibold">
                                [{item.assignedCopy.copyCode}]
                              </span>
                            )}
                          </div>
                        ))}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={r.status} />
                        {r.rejectionReason && (
                          <p className="text-xs text-rose-600 mt-1">{r.rejectionReason}</p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {r.status === 'PENDING' && (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleApprove(r.id)}
                              className="btn-primary !py-1.5 !px-3 text-xs"
                            >
                              <Check className="w-3.5 h-3.5" /> Duyệt &amp; Giữ chỗ
                            </button>
                            <button
                              type="button"
                              onClick={() => setRejectTarget(r)}
                              className="btn-danger !py-1.5 !px-3 text-xs"
                            >
                              <X className="w-3.5 h-3.5" /> Từ chối
                            </button>
                          </div>
                        )}
                        {r.status === 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => handleCheckoutFromRequest(r.id)}
                            className="btn-primary !py-1.5 !px-3 text-xs"
                          >
                            <Handshake className="w-3.5 h-3.5" /> Giao sách ngay
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="card-surface w-full max-w-md p-6 space-y-4">
            <h2 className="font-bold text-lg">
              Từ chối yêu cầu {rejectTarget.requestCode}
            </h2>
            <form onSubmit={handleReject} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Lý do từ chối *</label>
                <textarea
                  required
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Ví dụ: Sách đang phục vụ tiết học chuyên đề..."
                  className="input-field"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="btn-secondary"
                >
                  Đóng
                </button>
                <button type="submit" className="btn-danger">
                  Xác nhận từ chối
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
