'use client';

import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  message = 'Không thể tải dữ liệu từ máy chủ. Vui lòng thử lại.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="card-surface p-8 text-center max-w-lg mx-auto space-y-3">
      <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
        <AlertCircle className="w-6 h-6" />
      </div>
      <h3 className="text-base font-bold text-slate-900">Đã xảy ra lỗi tải dữ liệu</h3>
      <p className="text-sm text-slate-500">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-primary mt-2">
          <RefreshCw className="w-4 h-4" /> Thử lại
        </button>
      )}
    </div>
  );
}
