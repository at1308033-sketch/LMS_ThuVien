'use client';

import React, { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';

export default function ChangePasswordPage() {
  const { showToast } = useToast();
  const [current, setCurrent] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass !== confirmPass) {
      showToast('Mật khẩu xác nhận không khớp', 'warning');
      return;
    }
    setSaving(true);
    try {
      await api.changePassword(current, newPass);
      showToast('Đổi mật khẩu thành công!', 'success');
      setCurrent('');
      setNewPass('');
      setConfirmPass('');
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể đổi mật khẩu'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Đổi mật khẩu"
      subtitle="Cập nhật mật khẩu bảo vệ tài khoản của bạn"
    >
      <div className="max-w-lg mx-auto card-surface p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mật khẩu hiện tại *
            </label>
            <input
              type="password"
              required
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mật khẩu mới (tối thiểu 6 ký tự) *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Xác nhận mật khẩu mới *
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPass}
              onChange={(e) => setConfirmPass(e.target.value)}
              className="input-field"
            />
          </div>
          <button type="submit" disabled={saving} className="btn-primary w-full py-3">
            <KeyRound className="w-4 h-4" />
            {saving ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
          </button>
        </form>
      </div>
    </AppShell>
  );
}
