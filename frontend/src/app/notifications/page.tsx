'use client';

import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { api, getErrorMessage } from '@/services/api';
import { useToast } from '@/context/ToastContext';
import type { NotificationItem } from '@/types/lms';

export default function NotificationsPage() {
  const { showToast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getNotifications();
      setItems(res.items);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markAll = async () => {
    try {
      await api.markAllNotificationsRead();
      await load();
      showToast('Đã đánh dấu tất cả là đã đọc', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const markOne = async (id: string) => {
    try {
      await api.markNotificationRead(id);
      setItems((prev) => prev.map((x) => (x.id === id ? { ...x, isRead: true } : x)));
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppShell
      title="Thông báo cá nhân"
      subtitle="Theo dõi trạng thái duyệt yêu cầu mượn, gia hạn và nhắc hạn trả sách"
      actions={
        <button type="button" onClick={markAll} className="btn-secondary">
          <CheckCheck className="w-4 h-4" /> Đánh dấu đã đọc tất cả
        </button>
      }
    >
      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Đang tải thông báo...
        </div>
      ) : items.length === 0 ? (
        <div className="card-surface p-10 text-center space-y-2">
          <Bell className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-medium text-slate-600">Chưa có thông báo nào.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`card-surface p-4 flex items-start justify-between gap-4 ${
                n.isRead ? 'opacity-75' : 'border-l-4 border-l-blue-600'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-slate-900">{n.title}</span>
                  {!n.isRead && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                      Mới
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-600">{n.message}</p>
                <p className="text-xs text-slate-400">
                  {new Date(n.createdAt).toLocaleString('vi-VN')}
                </p>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => markOne(n.id)}
                  className="btn-secondary !py-1.5 !px-3 text-xs shrink-0"
                >
                  Đã đọc
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
