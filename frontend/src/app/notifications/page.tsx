'use client';

import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Check } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useToast } from '@/context/ToastContext';
import { api } from '@/services/api';
import type { NotificationItem } from '@/types/lms';

export default function NotificationsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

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

  const handleMarkRead = async (id: string) => {
    await api.markNotificationRead(id);
    setItems((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
    );
  };

  const handleMarkAll = async () => {
    await api.markAllNotificationsRead();
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    showToast('Đã đánh dấu tất cả là đã đọc', 'success');
  };

  return (
    <AppShell
      title="Trung tâm thông báo"
      subtitle="Thông báo hệ thống được phát sinh tự động qua Observer Pattern"
      actions={
        <button type="button" onClick={handleMarkAll} className="btn-secondary">
          <CheckCheck className="w-4 h-4" /> Đọc tất cả
        </button>
      }
    >
      <div className="max-w-3xl mx-auto space-y-3">
        {loading ? (
          <div className="card-surface p-8 text-center text-slate-400">Đang tải...</div>
        ) : items.length === 0 ? (
          <div className="card-surface p-10 text-center text-slate-400">
            Không có thông báo nào.
          </div>
        ) : (
          items.map((n) => (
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
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => handleMarkRead(n.id)}
                  className="p-2 rounded-lg text-blue-600 hover:bg-blue-100 shrink-0"
                  title="Đánh dấu đã đọc"
                >
                  <Check className="w-4 h-4" />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </AppShell>
  );
}
