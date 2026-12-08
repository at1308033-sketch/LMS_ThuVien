'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, Search, Eye, Edit3, Trash2, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { Reader } from '@/types/lms';

const READER_TYPES = ['Sinh viên', 'Giảng viên', 'Độc giả tự do'];
const READER_STATUSES = ['Hoạt động', 'Đã khóa'];

export default function ReadersPage() {
  const { showToast } = useToast();
  const [readers, setReaders] = useState<Reader[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
    try {
      setReaders(await api.getReaders());
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể tải danh sách độc giả'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return readers;
    return readers.filter(
      (r) =>
        r.name.toLowerCase().includes(query) ||
        r.id.toLowerCase().includes(query) ||
        r.card.toLowerCase().includes(query) ||
        r.email.toLowerCase().includes(query),
    );
  }, [readers, q]);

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

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Xác nhận xóa độc giả ${name} (${id})?`)) return;
    try {
      await api.deleteReader(id);
      showToast('Đã xóa độc giả', 'success');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể xóa độc giả'), 'error');
    }
  };

  return (
    <AppShell
      title="Quản lý độc giả"
      subtitle={`Tổng cộng ${readers.length} thẻ bạn đọc trong hệ thống`}
      actions={
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="w-4 h-4" /> Thêm độc giả
        </button>
      }
    >
      <div className="space-y-5">
        <div className="card-surface p-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm theo tên, mã độc giả, số thẻ, email..."
              className="input-field pl-11"
            />
          </div>
        </div>

        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Mã & Thẻ</th>
                  <th className="px-5 py-3.5">Họ tên</th>
                  <th className="px-5 py-3.5">Liên hệ</th>
                  <th className="px-5 py-3.5">Loại độc giả</th>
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
                      Không có độc giả nào.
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
                      <td className="px-5 py-3.5 text-slate-700">{r.type}</td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/readers/${encodeURIComponent(r.id)}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                            title="Chi tiết"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEdit(r)}
                            className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                            title="Sửa"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(r.id, r.name)}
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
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
    </AppShell>
  );
}
