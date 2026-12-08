'use client';

import React, { useEffect, useState } from 'react';
import {
  Database,
  Download,
  Upload,
  ShieldAlert,
  RefreshCw,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { ConfirmModal } from '@/components/ConfirmModal';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';

export default function SystemBackupPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [backingUp, setBackingUp] = useState(false);
  const [parsedBackup, setParsedBackup] = useState<any>(null);
  const [fileName, setFileName] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const loadStats = async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setStats(await api.getSystemStats());
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadStats();
  }, [user]);

  const handleBackup = async () => {
    setBackingUp(true);
    try {
      const snapshot = await api.downloadSystemBackup();
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lms-thuvien-backup-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Đã xuất và tải xuống file sao lưu JSON thành công!', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể tạo bản sao lưu'), 'error');
    } finally {
      setBackingUp(false);
    }
  };

  const handleFilePick = (file: File | null) => {
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const json = JSON.parse(String(reader.result || '{}'));
        if (!json?.data?.books || !json?.data?.readers) {
          showToast('File JSON không đúng định dạng sao lưu LMS Thư Viện', 'error');
          setParsedBackup(null);
          return;
        }
        setParsedBackup(json);
      } catch {
        showToast('Không thể đọc file JSON', 'error');
        setParsedBackup(null);
      }
    };
    reader.readAsText(file);
  };

  const confirmRestore = async () => {
    if (!parsedBackup) return;
    setRestoring(true);
    try {
      const res = await api.restoreSystemBackup(parsedBackup);
      showToast(res.message, 'success');
      setParsedBackup(null);
      setFileName('');
      setConfirmOpen(false);
      await loadStats();
    } catch (err) {
      showToast(getErrorMessage(err, 'Khôi phục dữ liệu thất bại'), 'error');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <AppShell
      title="Sao lưu & Khôi phục dữ liệu (Admin / IT)"
      subtitle="UC-16 & UC-18: Xuất snapshot JSON từ NeonDB và khôi phục an toàn qua Transaction"
      actions={
        isAdmin ? (
          <button type="button" onClick={loadStats} className="btn-secondary">
            <RefreshCw className="w-4 h-4" /> Làm mới
          </button>
        ) : undefined
      }
    >
      {!isAdmin ? (
        <div className="card-surface p-10 text-center space-y-3 max-w-lg mx-auto">
          <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
          <h3 className="text-lg font-bold text-slate-900">
            Chỉ dành cho Quản trị viên (Admin / IT)
          </h3>
          <p className="text-sm text-slate-500">
            Tính năng Sao lưu & Khôi phục dữ liệu được bảo vệ bởi RBAC.
          </p>
        </div>
      ) : loading ? (
        <div className="card-surface p-10 text-center text-slate-400">
          Đang tải thống kê cơ sở dữ liệu...
        </div>
      ) : (
        <div className="space-y-6">
          {/* DB Overview */}
          <div className="card-surface p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {stats?.database}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Serverless Region: <strong>{stats?.region}</strong> • Tổng{' '}
                    <strong>{stats?.totalRecords}</strong> bản ghi
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={backingUp}
                onClick={handleBackup}
                className="btn-primary"
              >
                <Download className="w-4 h-4" />
                {backingUp ? 'Đang xuất snapshot...' : 'Tải bản sao lưu JSON (Backup)'}
              </button>
            </div>

            {stats?.counts && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
                {Object.entries(stats.counts).map(([table, count]) => (
                  <div
                    key={table}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-100"
                  >
                    <p className="text-[11px] font-mono uppercase text-slate-500">
                      {table}
                    </p>
                    <p className="text-xl font-bold text-slate-900 mt-0.5">
                      {String(count)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Restore Box */}
          <div className="card-surface p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Upload className="w-4 h-4 text-blue-600" /> Khôi phục dữ liệu từ file
              Backup JSON (UC-18)
            </h3>
            <p className="text-sm text-slate-500">
              Chọn file `.json` đã sao lưu trước đó. Hệ thống sẽ thực hiện upsert an
              toàn trong 1 transaction theo đúng thứ tự khóa ngoại (Suppliers → Books
              → Readers → Loans → LoanItems → Fines → Reservations).
            </p>

            <input
              type="file"
              accept="application/json,.json"
              onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
              className="input-field py-2.5"
            />

            {parsedBackup && (
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="text-xs text-blue-900 space-y-1">
                  <p className="font-bold">File hợp lệ: {fileName}</p>
                  <p>
                    Ngày sao lưu:{' '}
                    {new Date(parsedBackup.exportedAt).toLocaleString('vi-VN')} • Sách:{' '}
                    <strong>{parsedBackup.data.books.length}</strong> • Độc giả:{' '}
                    <strong>{parsedBackup.data.readers.length}</strong> • Phiếu mượn:{' '}
                    <strong>{parsedBackup.data.loans?.length ?? 0}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="btn-primary shrink-0"
                >
                  Tiến hành khôi phục
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmOpen}
        title="Xác nhận khôi phục dữ liệu hệ thống?"
        description="Hệ thống sẽ đồng bộ (upsert) toàn bộ bản ghi từ file sao lưu vào NeonDB. Dữ liệu trùng mã sẽ được cập nhật theo bản sao lưu."
        confirmLabel="Khôi phục ngay"
        variant="danger"
        loading={restoring}
        onConfirm={confirmRestore}
        onCancel={() => setConfirmOpen(false)}
      />
    </AppShell>
  );
}
