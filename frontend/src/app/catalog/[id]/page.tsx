'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { CatalogBook } from '@/types/lms';

export default function CatalogBookDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();
  const [book, setBook] = useState<CatalogBook | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    api
      .getBookDetail(id)
      .then(setBook)
      .catch((err) => showToast(getErrorMessage(err), 'error'))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <AppShell
      title={book?.title ?? 'Chi tiết đầu sách'}
      subtitle="Thông tin thư mục và danh sách bản sao vật lý"
      requiredPermissions={['catalog:read']}
      actions={
        <Link href="/catalog" className="btn-secondary">
          <ArrowLeft className="w-4 h-4" /> Quay lại danh mục
        </Link>
      }
    >
      {loading || !book ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Đang tải chi tiết đầu sách...
        </div>
      ) : (
        <div className="space-y-6">
          <div className="card-surface p-6 grid md:grid-cols-3 gap-6">
            <div className="bg-slate-100 rounded-xl overflow-hidden h-64 flex items-center justify-center">
              {book.coverUrl ? (
                <img
                  src={book.coverUrl}
                  alt={book.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xs text-slate-400">Chưa có ảnh bìa</span>
              )}
            </div>
            <div className="md:col-span-2 space-y-3">
              <span className="inline-block px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold">
                {book.categoryName}
              </span>
              <h2 className="text-2xl font-bold text-slate-900">{book.title}</h2>
              <p className="text-sm text-slate-600">
                Tác giả: <strong>{book.authors.map((a) => a.name).join(', ')}</strong> · NXB:{' '}
                <strong>{book.publisherName ?? '-'}</strong>
              </p>
              <p className="text-xs text-slate-500">
                ISBN: <span className="font-mono">{book.isbn ?? '-'}</span> · Năm XB:{' '}
                {book.publishYear ?? '-'} · Khối khuyến nghị: {book.recommendedGradeMin ?? 10} -{' '}
                {book.recommendedGradeMax ?? 12}
              </p>
              <p className="text-sm text-slate-700">{book.description ?? 'Chưa có mô tả.'}</p>
              <div className="pt-2 flex gap-4 text-sm">
                <span>
                  Tổng bản sao: <strong>{book.totalCopies}</strong>
                </span>
                <span className="text-emerald-700">
                  Sẵn sàng mượn: <strong>{book.availableCopies}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="card-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-900">Danh sách bản sao vật lý</h3>
              <Link href="/inventory" className="text-xs font-semibold text-blue-600 hover:underline">
                Quản lý nhập kho bản sao
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2 pr-4">Mã bản sao (copyCode)</th>
                    <th className="py-2 pr-4">Vị trí kệ</th>
                    <th className="py-2">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(book.copies ?? []).map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-4 font-mono text-xs font-semibold">{c.copyCode}</td>
                      <td className="py-2.5 pr-4 text-xs">{c.shelfLocation ?? '-'}</td>
                      <td className="py-2.5">
                        <StatusBadge status={c.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
