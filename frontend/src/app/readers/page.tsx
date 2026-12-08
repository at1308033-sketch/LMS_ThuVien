'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  Eye,
  Edit3,
  Trash2,
  Lock,
  Unlock,
  Download,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { ConfirmModal } from '@/components/ConfirmModal';
import { ErrorState } from '@/components/ErrorState';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { Reader } from '@/types/lms';

const READER_TYPES = ['Sinh viên', 'Giảng viên', 'Độc giả tự do'];
const READER_STATUSES = ['Hoạt động', 'Đã khóa'];

export default function ReadersPage() {
  const { showToast } = useToast();
  const [readers, setReaders] = useState<Reader[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [typeFilter, setTypeFilter] = useState('Tất cả');
  const [statusFilter, setStatusFilter] = useState('Tất cả');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Reader | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    name: '',
    card: '',
    phone: '',
    email: '',
    type: 'Sinh viên',
    status: 'Hoạt động',
  });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      setReaders(await api.getReaders());
    } catch (err) {
      setError(getErrorMessage(err, 'Không thể tải danh sách độc giả'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return readers.filter((r) => {
      const matchType = typeFilter === 'Tất cả' || r.type === typeFilter;
      const matchStatus =
        statusFilter === 'Tất cả' || r.status === statusFilter;
      const matchQ =
        !query ||
        r.name.toLowerCase().includes(query) ||
        r.id.toLowerCase().includes(query) ||
        r.card.toLowerCase().includes(query) ||
        r.email.toLowerCase().includes(query);
      return matchType && matchStatus && matchQ;
    });
  }, [readers, q, typeFilter, statusFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      name: '',
      card: '',
      phone: '',
      email: '',
      type: 'Sinh viên',
      status: 'Hoạt động',
    });
    setModalOpen(true);
  };

  const openEdit = (reader: Reader) => {
    setEditingId(reader.id);
    setForm({
      name: reader.name,
      card: reader.card,
      phone: reader.phone,
      email: reader.email,
      type: reader.type,
      status: reader.status,
    });
    setModalOpen(true);
  };

  const handleToggleLock = async (reader: Reader) => {
    const nextStatus = reader.status === 'Đã khóa' ? 'Hoạt động' : 'Đã khóa';
    try {
      await api.updateReader(reader.id, { status: nextStatus });
      showToast(
        `Đã ${nextStatus === 'Đã khóa' ? 'khóa' : 'mở khóa'} thẻ độc giả ${reader.name}`,
        'success',
      );
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        card: form.card.trim() || undefined,
      };
      if (editingId) {
        await api.updateReader(editingId, payload);
        showToast('Đã cập nhật thông tin độc giả', 'success');
      } else {
        await api.createReader(payload);
        showToast('Đã thêm độc giả mới thành công', 'success');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể lưu thông tin độc giả'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteReader(deleteTarget.id);
      showToast(`Đã xóa độc giả ${deleteTarget.name}`, 'success');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể xóa độc giả'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const exportCsv = () => {
    const header = ['Mã độc giả', 'Số thẻ', 'Họ tên', 'SĐT', 'Email', 'Nhóm', 'Trạng thái'];
    const rows = filtered.map((r) => [
      r.id,
      r.card,
      `"${r.name.replace(/"/g, '""')}"`,
      r.phone,
      r.email,
      r.type,
      r.status,
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((row) => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `danh-sach-doc-gia-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell
      title="Quản lý độc giả"
      subtitle={`Hiển thị ${filtered.length} / ${readers.length} thẻ bạn đọc trong hệ thống`}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="btn-secondary hidden sm:inline-flex"
          >
            <Download className="w-4 h-4" /> Xuất CSV
          </button>
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus className="w-4 h-4" /> Thêm độc giả
          </button>
        </div>
      }
    >
      {error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <div className="space-y-5">
          <div className="card-surface p-4 flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm theo tên, mã độc giả, số thẻ, email..."
                className="input-field pl-11"
              />
            </div>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="input-field md:w-44"
            >
              <option value="Tất cả">Tất cả nhóm</option>
              {READER_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field md:w-44"
            >
              <option value="Tất cả">Tất cả trạng thái</option>
              {READER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="card-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Mã & Thẻ</th>
                    <th className="px-5 py-3.5">Họ tên</th>
                    <th className="px-5 py-3.5">Liên hệ</th>
                    <th className="px-5 py-3.5">Nhóm & Hạn mức</th>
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
                        Không có độc giả phù hợp.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <p className="font-mono text-xs font-bold text-slate-800">
                            {r.id}
                          </p>
                          <p className="text-xs text-slate-500">{r.card}</p>
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          <Link
                            href={`/readers/${encodeURIComponent(r.id)}`}
                            className="hover:text-blue-600"
                          >
                            {r.name}
                          </Link>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="text-slate-700">{r.phone}</p>
                          <p className="text-xs text-slate-500">{r.email}</p>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="text-slate-800 font-medium">{r.type}</p>
                          <p className="text-[11px] text-slate-500">
                            Tối đa {r.maxConcurrentBooks ?? 5} cuốn •{' '}
                            {r.defaultLoanDays ?? 14} ngày
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={r.status} />
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              href={`/readers/${encodeURIComponent(r.id)}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                              title="Chi tiết hồ sơ"
                            >
                              <Eye className="w-4 h-4" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleToggleLock(r)}
                              className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                              title={
                                r.status === 'Đã khóa' ? 'Mở khóa thẻ' : 'Khóa thẻ'
                              }
                            >
                              {r.status === 'Đã khóa' ? (
                                <Unlock className="w-4 h-4" />
                              ) : (
                                <Lock className="w-4 h-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(r)}
                              className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                              title="Chỉnh sửa"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(r)}
                              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                              title="Xóa"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? `Cập nhật độc giả ${editingId}` : 'Thêm độc giả mới'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Họ và tên *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Số thẻ (để trống để tự cấp)
                  </label>
                  <input
                    type="text"
                    value={form.card}
                    onChange={(e) => setForm({ ...form, card: e.target.value })}
                    placeholder="LIB-2026-XXX"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Số điện thoại *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nhóm độc giả
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="input-field"
                  >
                    {READER_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Trạng thái thẻ
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="input-field"
                  >
                    {READER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary"
                >
                  Hủy
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Đang lưu...' : 'Lưu thông tin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!deleteTarget}
        title={`Xóa độc giả ${deleteTarget?.name ?? ''}?`}
        description={`Xác nhận xóa thẻ độc giả ${deleteTarget?.id ?? ''} (${deleteTarget?.card ?? ''}). Nếu độc giả đã có lịch sử mượn/phạt, hệ thống sẽ giữ nguyên dữ liệu để đối soát.`}
        confirmLabel="Xóa độc giả"
        variant="danger"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
