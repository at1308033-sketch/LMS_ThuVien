'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, BookmarkCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { Book, Reader } from '@/types/lms';

export default function CatalogReservePage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { showToast } = useToast();
  const code = decodeURIComponent(params.code);

  const [book, setBook] = useState<Book | null>(null);
  const [readers, setReaders] = useState<Reader[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    readerId: '',
    readerName: '',
    email: '',
    phone: '',
    notifyMethod: 'email',
    notes: '',
  });

  useEffect(() => {
    Promise.all([api.getBookByCode(code), api.getReaders()])
      .then(([b, r]) => {
        setBook(b);
        setReaders(r);
      })
      .catch((err) => showToast(getErrorMessage(err), 'error'));
  }, [code]);

  const handleSelectReader = (readerId: string) => {
    const found = readers.find((r) => r.id === readerId);
    setForm((prev) => ({
      ...prev,
      readerId,
      readerName: found?.name ?? prev.readerName,
      email: found?.email ?? prev.email,
      phone: found?.phone ?? prev.phone,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.createReservation({
        bookCode: code,
        ...form,
      });
      showToast(res.message || 'Đặt trước sách thành công!', 'success');
      router.push(`/catalog/${encodeURIComponent(code)}`);
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể đặt trước sách'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Đặt trước tài liệu"
      subtitle={`Đăng ký giữ chỗ cho mã sách ${code}`}
      actions={
        <Link href={`/catalog/${encodeURIComponent(code)}`} className="btn-secondary">
          <ArrowLeft className="w-4 h-4" /> Quay lại
        </Link>
      }
    >
      <div className="max-w-2xl mx-auto space-y-6">
        {book && (
          <div className="card-surface p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-slate-500">{book.code}</p>
              <h3 className="text-base font-bold text-slate-900">{book.title}</h3>
              <p className="text-xs text-slate-500">{book.author}</p>
            </div>
            <StatusBadge status={book.status} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="card-surface p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Chọn nhanh từ danh sách độc giả (tuỳ chọn)
            </label>
            <select
              value={form.readerId}
              onChange={(e) => handleSelectReader(e.target.value)}
              className="input-field"
            >
              <option value="">-- Nhập thủ công --</option>
              {readers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} - {r.name} ({r.email})
                </option>
              ))}
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Họ tên độc giả *
              </label>
              <input
                type="text"
                required
                value={form.readerName}
                onChange={(e) => setForm({ ...form, readerName: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email nhận thông báo *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Số điện thoại
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Kênh thông báo (Strategy Pattern)
              </label>
              <select
                value={form.notifyMethod}
                onChange={(e) =>
                  setForm({ ...form, notifyMethod: e.target.value })
                }
                className="input-field"
              >
                <option value="email">Email + Thông báo hệ thống</option>
                <option value="in_app">Chỉ thông báo trong hệ thống</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ghi chú
            </label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="input-field"
              placeholder="Thời gian dự kiến đến nhận sách..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Link
              href={`/catalog/${encodeURIComponent(code)}`}
              className="btn-secondary"
            >
              Hủy
            </Link>
            <button type="submit" disabled={submitting} className="btn-primary">
              <BookmarkCheck className="w-4 h-4" />
              {submitting ? 'Đang gửi...' : 'Xác nhận đặt trước'}
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
