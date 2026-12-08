'use client';

import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) setName(user.name);
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.updateProfile({ name });
      setUser((prev) => (prev ? { ...prev, ...updated } : updated));
      showToast('Đã cập nhật hồ sơ cá nhân!', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể cập nhật hồ sơ'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell title="Hồ sơ cá nhân" subtitle="Quản lý thông tin tài khoản quản trị">
      <div className="max-w-xl mx-auto card-surface p-6 space-y-5">
        <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
          <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white text-xl font-bold flex items-center justify-center">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">{user?.name}</h3>
            <p className="text-sm text-slate-500">
              {user?.email} • <span className="uppercase">{user?.role}</span>
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Email (không thể thay đổi)
            </label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="input-field bg-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Họ và tên hiển thị *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
            />
          </div>
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="w-4 h-4" />
            {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </form>
      </div>
    </AppShell>
  );
}
