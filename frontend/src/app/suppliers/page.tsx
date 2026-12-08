'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Plus, Eye, Edit3, Trash2, Search, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { ConfirmModal } from '@/components/ConfirmModal';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { Supplier } from '@/types/lms';

export default function SuppliersPage() {
  const { showToast } = useToast();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('Tất cả');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Supplier | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    contact: '',
    phone: '',
    email: '',
    books: 0,
    status: 'Đang hợp tác',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      setSuppliers(await api.getSuppliers());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return suppliers.filter((s) => {
      const matchStatus =
        statusFilter === 'Tất cả' || s.status === statusFilter;
      const matchQ =
        !query ||
        s.id.toLowerCase().includes(query) ||
        s.name.toLowerCase().includes(query) ||
        s.contact.toLowerCase().includes(query) ||
        s.email.toLowerCase().includes(query);
      return matchStatus && matchQ;
    });
  }, [suppliers, q, statusFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      name: '',
      contact: '',
      phone: '',
      email: '',
      books: 0,
      status: 'Đang hợp tác',
    });
    setModalOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditingId(s.id);
    setForm({
      name: s.name,
      contact: s.contact,
      phone: s.phone,
      email: s.email,
      books: s.books,
      status: s.status,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.updateSupplier(editingId, form);
        showToast('Đã cập nhật nhà cung cấp', 'success');
      } else {
        await api.createSupplier(form);
        showToast('Đã thêm nhà cung cấp mới', 'success');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteSupplier(deleteTarget.id);
      showToast(`Đã xóa nhà cung cấp ${deleteTarget.name}`, 'success');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell
      title="Quản lý nhà cung cấp"
      subtitle="Đối tác xuất bản và phân phối tài liệu cho thư viện"
      actions={
        <button type="button" onClick={openCreate} className="btn-primary">
          <Plus className="w-4 h-4" /> Thêm nhà cung cấp
        </button>
      }
    >
      <div className="space-y-5">
        <div className="card-surface p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm theo mã, tên nhà cung cấp, người liên hệ, email..."
              className="input-field pl-11"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field sm:w-48"
          >
            <option value="Tất cả">Tất cả trạng thái</option>
            <option value="Đang hợp tác">Đang hợp tác</option>
            <option value="Tạm dừng">Tạm dừng</option>
          </select>
        </div>

        <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Mã NCC</th>
                <th className="px-5 py-3.5">Tên đơn vị</th>
                <th className="px-5 py-3.5">Người liên hệ</th>
                <th className="px-5 py-3.5">Số lượng sách</th>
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
                    Không tìm thấy nhà cung cấp phù hợp.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-slate-700">
                      {s.id}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      <Link
                        href={`/suppliers/${encodeURIComponent(s.id)}`}
                        className="hover:text-blue-600"
                      >
                        {s.name}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-slate-700">{s.contact}</p>
                      <p className="text-xs text-slate-500">
                        {s.phone} • {s.email}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-800">
                      {s.books} cuốn
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/suppliers/${encodeURIComponent(s.id)}`}
                          className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(s)}
                          className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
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
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'Cập nhật nhà cung cấp' : 'Thêm nhà cung cấp'}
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
                  Tên đơn vị *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input-field"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Người liên hệ *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.contact}
                    onChange={(e) => setForm({ ...form, contact: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Điện thoại *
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Số sách cung cấp
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.books}
                    onChange={(e) =>
                      setForm({ ...form, books: Number(e.target.value) })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Trạng thái
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="input-field"
                  >
                    <option value="Đang hợp tác">Đang hợp tác</option>
                    <option value="Tạm dừng">Tạm dừng</option>
                  </select>
                </div>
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
                  Lưu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmModal
        open={!!deleteTarget}
        title={`Xóa nhà cung cấp ${deleteTarget?.name ?? ''}?`}
        description="Các đầu sách đã liên kết sẽ vẫn được giữ nguyên trong kho thư viện."
        confirmLabel="Xóa nhà cung cấp"
        variant="danger"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
