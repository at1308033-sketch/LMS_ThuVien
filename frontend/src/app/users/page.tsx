'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, ShieldAlert, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { ConfirmModal } from '@/components/ConfirmModal';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { StaffUser } from '@/types/lms';

export default function UsersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<StaffUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'librarian',
  });

  const isAdmin = user?.role === 'admin';

  const loadData = async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setStaff(await api.getUsers());
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể tải danh sách nhân sự'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ name: '', email: '', password: '', role: 'librarian' });
    setModalOpen(true);
  };

  const openEdit = (u: StaffUser) => {
    setEditingId(u.id);
    setForm({ name: u.name, email: u.email, password: '', role: u.role });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await api.updateUser(editingId, {
          name: form.name,
          role: form.role,
          ...(form.password.trim() ? { password: form.password } : {}),
        });
        showToast('Đã cập nhật tài khoản nhân sự', 'success');
      } else {
        await api.createUser(form);
        showToast('Đã tạo tài khoản nhân sự mới', 'success');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteUser(deleteTarget.id);
      showToast(`Đã xóa tài khoản ${deleteTarget.name}`, 'success');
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
      title="Quản lý nhân sự & phân quyền (RBAC)"
      subtitle="Quản trị tài khoản Admin và Thủ thư — bảo vệ bởi RolesGuard ở Backend"
      actions={
        isAdmin ? (
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus className="w-4 h-4" /> Thêm nhân sự
          </button>
        ) : undefined
      }
    >
      {!isAdmin ? (
        <div className="card-surface p-10 text-center space-y-3 max-w-lg mx-auto">
          <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
          <h3 className="text-lg font-bold text-slate-900">
            Không đủ quyền truy cập
          </h3>
          <p className="text-sm text-slate-500">
            Chức năng quản lý tài khoản nhân sự chỉ dành cho vai trò{' '}
            <strong>Admin</strong> (RBAC).
          </p>
        </div>
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">ID</th>
                  <th className="px-5 py-3.5">Họ tên</th>
                  <th className="px-5 py-3.5">Email</th>
                  <th className="px-5 py-3.5">Vai trò</th>
                  <th className="px-5 py-3.5">Phiếu đã lập</th>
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
                ) : (
                  staff.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-500">
                        #{u.id}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {u.name}
                        {u.id === user?.id && (
                          <span className="ml-2 text-[11px] px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold">
                            Bạn
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{u.email}</td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            u.role === 'admin'
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : 'bg-sky-50 text-sky-700 border-sky-200'
                          }`}
                        >
                          {u.role === 'admin' ? 'Admin' : 'Thủ thư'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700 font-semibold">
                        {u.createdLoansCount}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(u)}
                            className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                            title="Sửa / Đổi vai trò / Reset mật khẩu"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {u.id !== user?.id && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(u)}
                              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                              title="Xóa tài khoản"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'Cập nhật tài khoản nhân sự' : 'Tạo tài khoản nhân sự'}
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
                  Họ tên *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  disabled={!!editingId}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-field disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Vai trò
                </label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="input-field"
                >
                  <option value="librarian">Thủ thư (Librarian)</option>
                  <option value="admin">Quản trị viên (Admin)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {editingId
                    ? 'Đặt lại mật khẩu mới (để trống nếu giữ nguyên)'
                    : 'Mật khẩu * (tối thiểu 6 ký tự)'}
                </label>
                <input
                  type="password"
                  required={!editingId}
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="input-field"
                />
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
                  {saving ? 'Đang lưu...' : 'Lưu tài khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmModal
        open={!!deleteTarget}
        title={`Xóa tài khoản ${deleteTarget?.name ?? ''}?`}
        description={`Tài khoản ${deleteTarget?.email ?? ''} sẽ bị thu hồi quyền truy cập ngay lập tức.`}
        confirmLabel="Xóa tài khoản"
        variant="danger"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
