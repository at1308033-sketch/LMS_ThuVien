'use client';

import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { AuditLogItem } from '@/types/lms';

export default function AuditLogPage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getAuditLogs({ limit: 100 })
      .then(setLogs)
      .catch((err) => showToast(getErrorMessage(err), 'error'))
      .finally(() => setLoading(false));
  }, []);

  const handleDownloadSnapshot = async () => {
    try {
      const snap = await api.getSystemSnapshot();
      const blob = new Blob([JSON.stringify(snap, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `school-lms-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Đã tải snapshot cấu hình hệ thống', 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppShell
      title="Nhật ký Thao tác Hệ thống (Audit Log)"
      subtitle="Theo dõi bất biến các sự kiện đăng nhập, phân quyền, mượn trả và thay đổi chính sách"
      requiredPermissions={['audit:read']}
      actions={
        <button type="button" onClick={handleDownloadSnapshot} className="btn-secondary">
          <Download className="w-4 h-4" /> Xuất Snapshot Hệ thống
        </button>
      }
    >
      <div className="card-surface overflow-hidden">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">Đang tải nhật ký...</p>
        ) : logs.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">Chưa có bản ghi nhật ký.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4">Người thực hiện</th>
                  <th className="py-3 px-4">Hành động</th>
                  <th className="py-3 px-4">Đối tượng</th>
                  <th className="py-3 px-4">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('vi-VN')}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-semibold">{log.actorUser?.fullName ?? 'System'}</p>
                      <p className="text-slate-400">{log.actorEmail ?? '-'}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-bold text-blue-700">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 text-xs">{log.entityType}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 max-w-md truncate">
                      {log.newValues ? JSON.stringify(log.newValues) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
