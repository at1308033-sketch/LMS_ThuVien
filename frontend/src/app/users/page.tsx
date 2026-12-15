'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  ShieldAlert,
  X,
  Search,
  Lock,
  Unlock,
  Users,
  GraduationCap,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { ConfirmModal } from '@/components/ConfirmModal';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { StaffUser } from '@/types/lms';

const ROLE_TABS = [
  { key: 'all', label: 'Tất cả' },
  { key: 'admin', label: 'Admin' },
  { key: 'librarian', label: 'Thủ thư' },
  { key: 'student', label: 'Sinh viên' },
];

export default function UsersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [usersList, setUsersList] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StaffUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
    phone: '',
    studentCode: '',
    faculty: 'Công nghệ Thông tin',
  });

  const isAdmin = user?.role === 'admin';

  const loadData = async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setUsersList(await api.getUsers());
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể tải danh sách người dùng'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  const stats = useMemo(() => {
    const total = usersList.length;
    const admins = usersList.filter((u) => u.role === 'admin').length;
    const librarians = usersList.filter((u) => u.role === 'librarian').length;
    const students = usersList.filter((u) => u.role === 'student').length;
    const locked = usersList.filter((u) => u.isActive === false).length;
    return { total, admins, librarians, students, locked };
  }, [usersList]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return usersList.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.studentCode || '').toLowerCase().includes(q) ||
        (u.readerCard || '').toLowerCase().includes(q) ||
        (u.faculty || '').toLowerCase().includes(q)
      );
    });
  }, [usersList, roleFilter, search]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      name: '',
      email: '',
      password: '',
      role: 'student',
      phone: '',
      studentCode: '',
      faculty: 'Công nghệ Thông tin',
    });
    setModalOpen(true);
  };

  const openEdit = (u: StaffUser) => {
    setEditingId(u.id);
    setForm({
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      phone: u.phone || '',
      studentCode: u.studentCode || '',
      faculty: u.faculty || '',
    });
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
          ...(form.role === 'student'
            ? {
                phone: form.phone || undefined,
                studentCode: form.studentCode,
                faculty: form.faculty,
              }
            : {}),
        });
        showToast('Đã cập nhật tài khoản người dùng', 'success');
      } else {
        await api.createUser({
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
          ...(form.role === 'student'
            ? {
                phone: form.phone || '0900000000',
                studentCode: form.studentCode || undefined,
                faculty: form.faculty || undefined,
              }
            : {}),
        });
        showToast('Đã tạo tài khoản người dùng mới', 'success');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (u: StaffUser) => {
    setTogglingId(u.id);
    try {
      const updated = await api.toggleUserStatus(u.id);
      showToast(
        updated.isActive
          ? `Đã mở khóa tài khoản ${u.name}`
          : `Đã khóa tài khoản ${u.name}`,
        'success',
      );
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setTogglingId(null);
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

  const roleBadge = (role: string) => {
    if (role === 'admin') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">
          Admin
        </span>
      );
    }
    if (role === 'student') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          Sinh viên
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
        Thủ thư
      </span>
    );
  };

  return (
    <AppShell
      title="Quản lý người dùng & phân quyền (RBAC)"
      subtitle="Quản trị tập trung tài khoản Admin, Thủ thư và Sinh viên — khóa/mở khóa đồng bộ thẻ thư viện"
      actions={
        isAdmin ? (
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus className="w-4 h-4" /> Thêm người dùng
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
            Chức năng quản lý tài khoản người dùng chỉ dành cho vai trò{' '}
            <strong>Admin</strong> (RBAC).
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="card-surface p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Tổng tài khoản</p>
                <p className="text-xl font-bold text-slate-900">{stats.total}</p>
              </div>
            </div>
            <div className="card-surface p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Admin</p>
                <p className="text-xl font-bold text-purple-700">{stats.admins}</p>
              </div>
            </div>
            <div className="card-surface p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Thủ thư</p>
                <p className="text-xl font-bold text-blue-700">{stats.librarians}</p>
              </div>
            </div>
            <div className="card-surface p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Sinh viên</p>
                <p className="text-xl font-bold text-emerald-700">{stats.students}</p>
              </div>
            </div>
            <div className="card-surface p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-500">Đang khóa</p>
                <p className="text-xl font-bold text-rose-600">{stats.locked}</p>
              </div>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="card-surface p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="flex flex-wrap gap-1.5">
              {ROLE_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setRoleFilter(t.key)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                    roleFilter === t.key
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên, email, MSSV, số thẻ..."
                className="input-field pl-10"
              />
            </div>
          </div>

          {/* Users Table */}
          <div className="card-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">ID</th>
                    <th className="px-5 py-3.5">Họ tên & Email</th>
                    <th className="px-5 py-3.5">Vai trò</th>
                    <th className="px-5 py-3.5">MSSV / Thẻ thư viện</th>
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
                        Không tìm thấy tài khoản phù hợp
                      </td>
                    </tr>
                  ) : (
                    filtered.map((u) => {
                      const active = u.isActive !== false;
                      return (
                        <tr key={u.id} className="hover:bg-slate-50/70">
                          <td className="px-5 py-3.5 font-mono text-xs text-slate-500">
                            #{u.id}
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-slate-900">{u.name}</p>
                            <p className="text-xs text-slate-500">{u.email}</p>
                          </td>
                          <td className="px-5 py-3.5">{roleBadge(u.role)}</td>
                          <td className="px-5 py-3.5 text-xs">
                            {u.readerCard ? (
                              <div>
                                <p className="font-mono font-semibold text-slate-800">
                                  {u.readerCard}
                                  {u.studentCode ? ` • ${u.studentCode}` : ''}
                                </p>
                                {u.faculty && (
                                  <p className="text-slate-500">{u.faculty}</p>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">
                                Nhân sự ({u.createdLoansCount} phiếu đã lập)
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                active
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {active ? 'Hoạt động' : 'Đã khóa'}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {user?.id !== u.id && (
                                <button
                                  type="button"
                                  disabled={togglingId === u.id}
                                  onClick={() => handleToggleStatus(u)}
                                  title={active ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                                  className={`p-2 rounded-lg transition ${
                                    active
                                      ? 'text-amber-600 hover:bg-amber-50'
                                      : 'text-emerald-600 hover:bg-emerald-50'
                                  }`}
                                >
                                  {active ? (
                                    <Lock className="w-4 h-4" />
                                  ) : (
                                    <Unlock className="w-4 h-4" />
                                  )}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEdit(u)}
                                title="Chỉnh sửa / Đổi mật khẩu"
                                className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              {user?.id !== u.id && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(u)}
                                  title="Xóa tài khoản"
                                  className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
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
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card-surface w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Cập nhật tài khoản người dùng' : 'Thêm tài khoản người dùng'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Họ tên *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input-field"
                  placeholder="Nguyễn Văn A"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  disabled={Boolean(editingId)}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-field disabled:bg-slate-100"
                  placeholder="user@hcmute.edu.vn"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vai trò *
                  </label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="input-field"
                  >
                    <option value="student">Sinh viên</option>
                    <option value="librarian">Thủ thư</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {editingId ? 'Mật khẩu mới (tùy chọn)' : 'Mật khẩu *'}
                  </label>
                  <input
                    type="password"
                    required={!editingId}
                    minLength={editingId ? undefined : 6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="input-field"
                    placeholder={editingId ? 'Để trống nếu giữ nguyên' : '≥ 6 ký tự'}
                  />
                </div>
              </div>

              {form.role === 'student' && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <p className="text-xs font-semibold text-slate-700">
                    Thông tin Sinh viên (liên kết thẻ thư viện)
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        MSSV
                      </label>
                      <input
                        value={form.studentCode}
                        onChange={(e) =>
                          setForm({ ...form, studentCode: e.target.value })
                        }
                        className="input-field font-mono"
                        placeholder="22110447"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Số điện thoại
                      </label>
                      <input
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className="input-field"
                        placeholder="0909123456"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Khoa / Ngành học
                    </label>
                    <input
                      value={form.faculty}
                      onChange={(e) => setForm({ ...form, faculty: e.target.value })}
                      className="input-field"
                      placeholder="Công nghệ Thông tin"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary"
                >
                  Hủy
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Đang lưu...' : editingId ? 'Lưu thay đổi' : 'Tạo tài khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xóa tài khoản người dùng"
        description={`Bạn có chắc chắn muốn xóa tài khoản "${deleteTarget?.name}" (${deleteTarget?.email})?`}
        confirmLabel="Xóa tài khoản"
        variant="danger"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </AppShell>
  );
}
