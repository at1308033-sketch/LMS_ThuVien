'use client';

import React, { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .getProfile()
      .then((profile) => {
        setUser(profile);
        setFullName(profile.fullName);
        localStorage.setItem('lms_user', JSON.stringify(profile));
      })
      .catch(() => {});
  }, [setUser]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.updateProfile({ fullName });
      setUser(updated);
      localStorage.setItem('lms_user', JSON.stringify(updated));
      showToast('Đã cập nhật hồ sơ cá nhân', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell title="Hồ sơ cá nhân" subtitle="Thông tin tài khoản và thẻ thư viện">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface p-6 space-y-4">
          <h2 className="font-bold text-slate-900">Thông tin tài khoản</h2>
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Họ và tên
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-slate-500">Email</p>
                <p className="font-semibold text-slate-900 mt-0.5">{user?.email}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <p className="text-slate-500">Tên đăng nhập</p>
                <p className="font-semibold text-slate-900 mt-0.5">{user?.username}</p>
              </div>
            </div>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Đang lưu...' : 'Lưu thông tin'}
            </button>
          </form>
        </div>

        <div className="card-surface p-6 space-y-4">
          <h2 className="font-bold text-slate-900">Vai trò & Thẻ thư viện</h2>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Vai trò</span>
              <span className="font-semibold">{user?.roles.join(', ')}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Trạng thái tài khoản</span>
              <StatusBadge status={user?.status ?? 'ACTIVE'} />
            </div>
            {user?.cardNumber && (
              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Số thẻ thư viện</span>
                <span className="font-mono font-bold text-blue-700">{user.cardNumber}</span>
              </div>
            )}
            {user?.className && (
              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Lớp học / Cấp</span>
                <span className="font-semibold">
                  Lớp {user.className} ({user.academicYearName})
                </span>
              </div>
            )}
            {user?.department && (
              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Tổ bộ môn</span>
                <span className="font-semibold">{user.department}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
