'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { api } from '@/services/api';
import type { AuditLogItem } from '@/types/lms';

export default function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getAuditLogs()
      .then(setLogs)
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return logs;
    return logs.filter(
      (l) =>
        l.action.toLowerCase().includes(query) ||
        l.details.toLowerCase().includes(query) ||
        l.user.toLowerCase().includes(query),
    );
  }, [logs, q]);

  return (
    <AppShell
      title="Nhật ký hệ thống (Audit Log)"
      subtitle="Ghi nhận tự động mọi hành động nghiệp vụ thông qua Observer Pattern (@nestjs/event-emitter)"
    >
      <div className="space-y-5">
        <div className="card-surface p-4">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Lọc theo hành động, chi tiết hoặc người thực hiện..."
              className="input-field pl-11"
            />
          </div>
        </div>

        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Thời gian</th>
                  <th className="px-5 py-3.5">Người thực hiện</th>
                  <th className="px-5 py-3.5">Hành động</th>
                  <th className="px-5 py-3.5">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-slate-400">
                      Đang tải nhật ký...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-slate-400">
                      Không có bản ghi nào.
                    </td>
                  </tr>
                ) : (
                  filtered.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                        {new Date(log.date).toLocaleString('vi-VN')}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-800 whitespace-nowrap">
                        {log.user}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-xs font-semibold">
                          <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                          {log.action}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{log.details}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
