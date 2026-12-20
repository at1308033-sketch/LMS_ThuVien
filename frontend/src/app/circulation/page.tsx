'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Handshake,
  RefreshCw,
  RotateCcw,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type {
  BookCopyRecord,
  BorrowTransactionRecord,
  StudentRecord,
  TeacherRecord,
} from '@/types/lms';

export default function CirculationWorkstationPage() {
  const { showToast } = useToast();
  const [transactions, setTransactions] = useState<BorrowTransactionRecord[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [teachers, setTeachers] = useState<TeacherRecord[]>([]);
  const [availableCopies, setAvailableCopies] = useState<BookCopyRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [borrowerUserId, setBorrowerUserId] = useState('');
  const [selectedCopyCode, setSelectedCopyCode] = useState('');
  const [checkoutNotes, setCheckoutNotes] = useState('');

  const [returnTarget, setReturnTarget] = useState<{
    txId: string;
    copyCode: string;
    title: string;
  } | null>(null);
  const [returnCondition, setReturnCondition] = useState<'GOOD' | 'WORN' | 'DAMAGED' | 'LOST'>('GOOD');
  const [violationNote, setViolationNote] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [txList, stList, tcList, copyList] = await Promise.all([
        api.getAllTransactions(),
        api.getStudents(),
        api.getTeachers(),
        api.getCopies({ status: 'AVAILABLE' }),
      ]);
      setTransactions(txList);
      setStudents(stList);
      setTeachers(tcList);
      setAvailableCopies(copyList);
      if (!borrowerUserId && stList[0]) setBorrowerUserId(stList[0].userId);
      if (!selectedCopyCode && copyList[0]) setSelectedCopyCode(copyList[0].copyCode);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const tx = await api.checkout({
        borrowerUserId,
        copyCodes: [selectedCopyCode],
        notes: checkoutNotes || undefined,
      });
      showToast(`Đã giao sách phiếu ${tx.transactionCode}`, 'success');
      setCheckoutNotes('');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleConfirmReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    try {
      await api.returnItems(returnTarget.txId, [
        {
          copyCode: returnTarget.copyCode,
          condition: returnCondition,
          violationNote: violationNote || undefined,
        },
      ]);
      showToast(`Đã xác nhận trả bản sao ${returnTarget.copyCode}`, 'success');
      setReturnTarget(null);
      setViolationNote('');
      setReturnCondition('GOOD');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleReviewRenewal = async (txId: string, approve: boolean) => {
    try {
      await api.reviewRenewal(
        txId,
        approve,
        approve ? 'Thủ thư đồng ý gia hạn' : 'Không đủ điều kiện gia hạn',
      );
      showToast(approve ? 'Đã duyệt gia hạn sách!' : 'Đã từ chối gia hạn.', 'success');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleSweepOverdue = async () => {
    try {
      const res = await api.sweepOverdue();
      showToast(`Đã quét quá hạn: cập nhật ${res.markedOverdue} phiếu và gửi nhắc hạn.`, 'success');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const pendingRenewals = transactions.filter((t) => t.renewalRequestStatus === 'PENDING');

  return (
    <AppShell
      title="Quầy Giao / Trả / Gia hạn / Quá hạn"
      subtitle="Nghiệp vụ lưu thông tại quầy Thủ thư với giao dịch Transaction đảm bảo không mượn trùng bản sao"
      requiredPermissions={['circulation:checkout']}
      actions={
        <button type="button" onClick={handleSweepOverdue} className="btn-secondary">
          <AlertTriangle className="w-4 h-4 text-amber-600" /> Quét &amp; Nhắc quá hạn
        </button>
      }
    >
      <div className="space-y-6">
        {/* Direct Checkout Card */}
        <section className="card-surface p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Handshake className="w-5 h-5 text-blue-600" />
            <h2 className="font-bold text-slate-900">Giao sách trực tiếp tại quầy (Checkout)</h2>
          </div>
          <form onSubmit={handleCheckout} className="grid md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold mb-1">Bạn đọc (HS / GV)</label>
              <select
                value={borrowerUserId}
                onChange={(e) => setBorrowerUserId(e.target.value)}
                className="input-field"
              >
                <optgroup label="Học sinh">
                  {students.map((s) => (
                    <option key={s.id} value={s.userId}>
                      {s.user.fullName} - Lớp {s.schoolClass.name} ({s.libraryCardNumber})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Giáo viên">
                  {teachers.map((t) => (
                    <option key={t.id} value={t.userId}>
                      {t.user.fullName} - GV ({t.libraryCardNumber})
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Bản sao sẵn sàng (AVAILABLE)</label>
              <select
                value={selectedCopyCode}
                onChange={(e) => setSelectedCopyCode(e.target.value)}
                className="input-field"
              >
                {availableCopies.map((c) => (
                  <option key={c.id} value={c.copyCode}>
                    {c.copyCode} - {c.bookTitle}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Ghi chú</label>
              <input
                type="text"
                value={checkoutNotes}
                onChange={(e) => setCheckoutNotes(e.target.value)}
                placeholder="Ghi chú quầy..."
                className="input-field"
              />
            </div>

            <button
              type="submit"
              disabled={!borrowerUserId || !selectedCopyCode}
              className="btn-primary justify-center"
            >
              Xác nhận giao sách
            </button>
          </form>
        </section>

        {/* Pending Renewals Queue (Decision #4) */}
        {pendingRenewals.length > 0 && (
          <section className="card-surface p-5 border-l-4 border-l-amber-500 space-y-3">
            <div className="flex items-center gap-2">
              <RefreshCw className="w-5 h-5 text-amber-600" />
              <h2 className="font-bold text-slate-900">
                Yêu cầu gia hạn chờ Thủ thư duyệt ({pendingRenewals.length})
              </h2>
            </div>
            <div className="space-y-2">
              {pendingRenewals.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="text-sm">
                    <span className="font-mono font-bold mr-2">{tx.transactionCode}</span>
                    <strong>{tx.borrower.fullName}</strong> · Sách:{' '}
                    {tx.items.map((i) => i.bookCopy.book.title).join(', ')} (Hạn hiện tại:{' '}
                    {new Date(tx.dueDate).toLocaleDateString('vi-VN')}, đã gia hạn {tx.renewCount}/
                    {tx.policy.maxRenewals})
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleReviewRenewal(tx.id, true)}
                      className="btn-primary !py-1.5 !px-3 text-xs"
                    >
                      <Check className="w-3.5 h-3.5" /> Duyệt gia hạn
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewRenewal(tx.id, false)}
                      className="btn-danger !py-1.5 !px-3 text-xs"
                    >
                      <X className="w-3.5 h-3.5" /> Từ chối
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Active & Historical Transactions Table */}
        <section className="card-surface overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <h2 className="font-bold text-slate-900">Danh sách Giao dịch Mượn / Trả</h2>
          </div>
          {loading ? (
            <p className="p-8 text-center text-sm text-slate-500">Đang tải giao dịch...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Mã phiếu</th>
                    <th className="py-3 px-4">Bạn đọc</th>
                    <th className="py-3 px-4">Bản sao sách &amp; Tình trạng</th>
                    <th className="py-3 px-4">Ngày mượn / Hạn trả</th>
                    <th className="py-3 px-4">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx) => (
                    <tr key={tx.id}>
                      <td className="py-3 px-4 font-mono text-xs font-bold">{tx.transactionCode}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold">{tx.borrower.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {tx.borrower.studentProfile
                            ? `HS Lớp ${tx.borrower.studentProfile.schoolClass.name}`
                            : tx.borrower.teacherProfile
                              ? `GV ${tx.borrower.teacherProfile.department ?? ''}`
                              : tx.borrower.email}
                        </p>
                      </td>
                      <td className="py-3 px-4 space-y-2">
                        {tx.items.map((item) => {
                          const canReturn =
                            item.status === 'BORROWED' || item.status === 'OVERDUE';
                          return (
                            <div
                              key={item.id}
                              className="flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <span>
                                <strong className="font-mono">{item.bookCopy.copyCode}</strong> -{' '}
                                {item.bookCopy.book.title}
                              </span>
                              {canReturn ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReturnTarget({
                                      txId: tx.id,
                                      copyCode: item.bookCopy.copyCode,
                                      title: item.bookCopy.book.title,
                                    })
                                  }
                                  className="btn-secondary !py-1 !px-2 text-xs"
                                >
                                  <RotateCcw className="w-3 h-3" /> Trả cuốn này
                                </button>
                              ) : (
                                <StatusBadge status={item.status} />
                              )}
                            </div>
                          );
                        })}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p>{new Date(tx.borrowDate).toLocaleDateString('vi-VN')}</p>
                        <p className="font-semibold text-slate-700">
                          Hạn: {new Date(tx.dueDate).toLocaleDateString('vi-VN')}
                        </p>
                      </td>
                      <td className="py-3 px-4 space-y-1">
                        <StatusBadge status={tx.status} />
                        {tx.renewalRequestStatus !== 'NONE' && (
                          <div>
                            <StatusBadge status={tx.renewalRequestStatus} />
                          </div>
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

      {returnTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="card-surface w-full max-w-md p-6 space-y-4">
            <h2 className="font-bold text-lg">
              Xác nhận trả bản sao {returnTarget.copyCode}
            </h2>
            <p className="text-xs text-slate-500">{returnTarget.title}</p>
            <form onSubmit={handleConfirmReturn} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Tình trạng khi trả *</label>
                <select
                  value={returnCondition}
                  onChange={(e) => setReturnCondition(e.target.value as any)}
                  className="input-field"
                >
                  <option value="GOOD">Tốt (Trả về Sẵn sàng)</option>
                  <option value="WORN">Cũ nhẹ (Trả về Sẵn sàng)</option>
                  <option value="DAMAGED">Hư hỏng (Chuyển DAMAGED &amp; ghi nhận vi phạm)</option>
                  <option value="LOST">Mất sách (Chuyển LOST &amp; ghi nhận bồi thường)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Ghi chú / Biên bản (nếu hỏng/mất)</label>
                <textarea
                  rows={2}
                  value={violationNote}
                  onChange={(e) => setViolationNote(e.target.value)}
                  className="input-field"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReturnTarget(null)}
                  className="btn-secondary"
                >
                  Hủy
                </button>
                <button type="submit" className="btn-primary">
                  Xác nhận trả sách
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
