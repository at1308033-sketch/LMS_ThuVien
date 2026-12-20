'use client';

import React, { useEffect, useState } from 'react';
import { Lock, Plus, ShieldCheck, Unlock } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { PermissionRecord, RoleRecord, UserRecord } from '@/types/lms';

export default function UsersRbacPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [permissions, setPermissions] = useState<PermissionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('123456');
  const [roleCode, setRoleCode] = useState('LIBRARIAN');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [uList, matrix] = await Promise.all([api.getUsers(), api.getRbacMatrix()]);
      setUsers(uList);
      setRoles(matrix.roles);
      setPermissions(matrix.permissions);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createUser({
        username,
        email,
        fullName,
        password,
        roleCodes: [roleCode],
      });
      showToast('Đã tạo tài khoản mới thành công', 'success');
      setUsername('');
      setEmail('');
      setFullName('');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const toggleUserStatus = async (u: UserRecord) => {
    const next = u.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
    try {
      await api.updateUser(u.id, { status: next });
      showToast(`Đã cập nhật trạng thái tài khoản sang ${next}`, 'success');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const togglePermissionForRole = async (role: RoleRecord, permCode: string) => {
    const nextPerms = role.permissions.includes(permCode)
      ? role.permissions.filter((p) => p !== permCode)
      : [...role.permissions, permCode];
    try {
      await api.updateRolePermissions(role.code, nextPerms);
      showToast(`Đã cập nhật quyền ${permCode} cho vai trò ${role.code}`, 'success');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppShell
      title="Quản lý Tài khoản & Ma trận Phân quyền RBAC"
      subtitle="Quản trị viên cấp tài khoản, khóa/mở khóa và cấu hình quyền chi tiết cho 4 vai trò"
      requiredPermissions={['user:manage']}
    >
      <div className="space-y-6">
        <form
          onSubmit={handleCreateUser}
          className="card-surface p-4 grid md:grid-cols-6 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-semibold mb-1">Tên đăng nhập *</label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Email *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Họ tên *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Mật khẩu *</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Vai trò</label>
            <select
              value={roleCode}
              onChange={(e) => setRoleCode(e.target.value)}
              className="input-field"
            >
              <option value="ADMIN">ADMIN (Quản trị viên)</option>
              <option value="LIBRARIAN">LIBRARIAN (Thủ thư)</option>
              <option value="TEACHER">TEACHER (Giáo viên)</option>
              <option value="STUDENT">STUDENT (Học sinh)</option>
            </select>
          </div>
          <button type="submit" className="btn-primary justify-center">
            <Plus className="w-4 h-4" /> Tạo tài khoản
          </button>
        </form>

        <div className="card-surface overflow-x-auto">
          {loading ? (
            <p className="p-8 text-center text-sm text-slate-500">Đang tải tài khoản...</p>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Tài khoản &amp; Họ tên</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Vai trò</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold">{u.fullName}</p>
                      <p className="font-mono text-xs text-slate-500">{u.username}</p>
                    </td>
                    <td className="py-3 px-4 text-xs">{u.email}</td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      {u.roles.join(', ')}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={u.status} />
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleUserStatus(u)}
                        className="btn-secondary !py-1.5 !px-3 text-xs"
                      >
                        {u.status === 'ACTIVE' ? (
                          <>
                            <Lock className="w-3.5 h-3.5" /> Khóa
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3.5 h-3.5" /> Mở khóa
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* RBAC Matrix */}
        <section className="card-surface p-5 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-600" />
            <h2 className="font-bold text-slate-900">Ma trận Quyền truy cập RBAC theo Vai trò</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Mã quyền (Permission)</th>
                  <th className="py-2.5 px-3">Mô tả</th>
                  {roles.map((r) => (
                    <th key={r.id} className="py-2.5 px-3 text-center">
                      {r.code}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {permissions.map((perm) => (
                  <tr key={perm.id}>
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">
                      {perm.code}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{perm.description ?? '-'}</td>
                    {roles.map((r) => (
                      <td key={r.id} className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={r.permissions.includes(perm.code)}
                          onChange={() => togglePermissionForRole(r, perm.code)}
                          aria-label={`${r.code} ${perm.code}`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
