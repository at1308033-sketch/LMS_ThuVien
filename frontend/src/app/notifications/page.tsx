'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCheck, Check, Plus, Trash2, Send, X } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { NotificationItem } from '@/types/lms';

export default function NotificationsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [sendingReminders, setSendingReminders] = useState(false);
  const [form, setForm] = useState({ title: '', message: '', type: 'info' });

  const loadData = async () => {
    setLoading(true);
    try {
      setItems(await api.getNotifications());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(
    () => (filter === 'unread' ? items.filter((n) => !n.isRead) : items),
    [items, filter],
  );

  const notifyBadgeRefresh = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('lms:notifications-updated'));
    }
  };

  const handleMarkRead = async (id: string) => {
    await api.markNotificationRead(id);
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
    );
    notifyBadgeRefresh();
  };

  const handleMarkAll = async () => {
    await api.markAllNotificationsRead();
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    notifyBadgeRefresh();
    showToast('Đã đánh dấu tất cả là đã đọc', 'success');
  };

  const handleSendDueReminders = async () => {
    setSendingReminders(true);
    try {
      const res = await api.sendDueReminders();
      showToast(res.message, res.remindedCount > 0 ? 'success' : 'info');
      notifyBadgeRefresh();
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSendingReminders(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteNotification(id);
      setItems((prev) => prev.filter((n) => n.id !== id));
      notifyBadgeRefresh();
      showToast('Đã xóa thông báo', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createNotification(form);
      showToast('Đã gửi thông báo nội bộ', 'success');
      setModalOpen(false);
      setForm({ title: '', message: '', type: 'info' });
      notifyBadgeRefresh();
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppShell
      title="Trung tâm thông báo"
      subtitle="Thông báo hệ thống phát sinh tự động qua Observer Pattern và thông báo nội bộ"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={sendingReminders}
            onClick={handleSendDueReminders}
            className="btn-secondary text-xs sm:text-sm"
            title="Quét phiếu sắp đến hạn trong 3 ngày (RQ-09)"
          >
            <Send className="w-4 h-4" />
            {sendingReminders ? 'Đang gửi...' : 'Nhắc hạn trả (3 ngày)'}
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="btn-primary text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4" /> Tạo thông báo
          </button>
          <button
            type="button"
            onClick={handleMarkAll}
            className="btn-secondary text-xs sm:text-sm"
          >
            <CheckCheck className="w-4 h-4" /> Đọc tất cả
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold ${
              filter === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            Tất cả ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold ${
              filter === 'unread'
                ? 'bg-blue-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            Chưa đọc ({items.filter((n) => !n.isRead).length})
          </button>
        </div>

        {loading ? (
          <div className="card-surface p-8 text-center text-slate-400">Đang tải...</div>
        ) : filtered.length === 0 ? (
          <div className="card-surface p-10 text-center text-slate-400">
            Không có thông báo nào.
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n.id}
              className={`card-surface p-5 flex items-start justify-between gap-4 transition ${
                !n.isRead ? 'border-blue-300 bg-blue-50/30' : ''
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    n.type === 'warning' || n.type === 'error'
                      ? 'bg-amber-100 text-amber-600'
                      : n.type === 'success'
                        ? 'bg-emerald-100 text-emerald-600'
                        : 'bg-blue-100 text-blue-600'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{n.title}</h3>
                  <p className="text-sm text-slate-600 mt-0.5">{n.message}</p>
                  <p className="text-xs text-slate-400 mt-1.5">
                    {new Date(n.date).toLocaleString('vi-VN')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n.id)}
                    className="p-2 rounded-lg text-blue-600 hover:bg-blue-100"
                    title="Đánh dấu đã đọc"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(n.id)}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  title="Xóa thông báo"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                Tạo thông báo nội bộ
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tiêu đề *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mức độ
                </label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="input-field"
                >
                  <option value="info">Thông tin (Info)</option>
                  <option value="success">Hoàn tất (Success)</option>
                  <option value="warning">Cảnh báo (Warning)</option>
                  <option value="error">Khẩn cấp (Error)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nội dung *
                </label>
                <textarea
                  required
                  rows={3}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className="input-field"
                />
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
                  Gửi thông báo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
