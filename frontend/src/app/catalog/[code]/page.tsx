'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  BookmarkPlus,
  BookOpen,
  Building2,
  Calendar,
  Tag,
  Trash2,
  User,
  Wrench,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { ConfirmModal } from '@/components/ConfirmModal';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { Book } from '@/types/lms';

export default function CatalogDetailPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { showToast } = useToast();
  const code = decodeURIComponent(params.code);
  const [book, setBook] = useState<Book | null>(null);
  const [relatedBooks, setRelatedBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadBook = () => {
    setLoading(true);
    Promise.all([
      api.getBookByCode(code),
      api.getRelatedBooks(code).catch(() => []),
    ])
      .then(([b, rel]) => {
        setBook(b);
        setRelatedBooks(rel);
      })
      .catch((err) => showToast(getErrorMessage(err, 'Không tìm thấy sách'), 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBook();
  }, [code]);

  const handleToggleMaintenance = async () => {
    if (!book) return;
    const nextStatus = book.status === 'Bảo trì' ? 'Sẵn sàng' : 'Bảo trì';
    try {
      await api.updateBook(code, { status: nextStatus });
      showToast(`Đã chuyển sách sang trạng thái "${nextStatus}"`, 'success');
      loadBook();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.deleteBook(code);
      showToast('Đã xóa sách thành công', 'success');
      router.push('/catalog');
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể xóa sách'), 'error');
      setConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell
      title="Chi tiết tài liệu"
      subtitle={`Mã tài liệu: ${code}`}
      actions={
        <Link href="/catalog" className="btn-secondary">
          <ArrowLeft className="w-4 h-4" /> Quay lại danh mục
        </Link>
      }
    >
      {loading ? (
        <div className="card-surface p-8 text-center text-slate-400">
          Đang tải chi tiết sách...
        </div>
      ) : !book ? (
        <div className="card-surface p-8 text-center text-slate-500">
          Không tìm thấy sách có mã {code}.
        </div>
      ) : (
        <div className="space-y-6">
          <div className="card-surface p-6 lg:p-8 grid md:grid-cols-12 gap-8">
            <div className="md:col-span-4">
              <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
                {book.cover ? (
                  <img
                    src={book.cover}
                    alt={book.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <BookOpen className="w-16 h-16 text-slate-300" />
                )}
              </div>
            </div>

            <div className="md:col-span-8 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                    {book.code}
                  </span>
                  <StatusBadge status={book.status} />
                </div>

                <h1 className="text-2xl font-bold text-slate-900">{book.title}</h1>

                <div className="grid sm:grid-cols-2 gap-4 pt-2">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center gap-3">
                    <User className="w-4 h-4 text-blue-600" />
                    <div>
                      <p className="text-[11px] text-slate-500">Tác giả</p>
                      <p className="text-sm font-semibold text-slate-900">
                        {book.author}
                      </p>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center gap-3">
                    <Tag className="w-4 h-4 text-blue-600" />
                    <div>
                      <p className="text-[11px] text-slate-500">Thể loại</p>
                      <p className="text-sm font-semibold text-slate-900">
                        {book.category}
                      </p>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center gap-3">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    <div>
                      <p className="text-[11px] text-slate-500">Năm xuất bản</p>
                      <p className="text-sm font-semibold text-slate-900">
                        {book.publishYear || 'Chưa cập nhật'}
                      </p>
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center gap-3">
                    <Building2 className="w-4 h-4 text-blue-600" />
                    <div>
                      <p className="text-[11px] text-slate-500">Nhà cung cấp</p>
                      <p className="text-sm font-semibold text-slate-900">
                        {book.supplierName || 'Kho thư viện'}
                      </p>
                    </div>
                  </div>
                </div>

                {book.description && (
                  <div className="pt-2">
                    <p className="text-xs font-semibold text-slate-500 mb-1">Mô tả</p>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {book.description}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-3 pt-4 border-t border-slate-100">
                <Link
                  href={`/catalog/${encodeURIComponent(book.code)}/reserve`}
                  className="btn-primary"
                >
                  <BookmarkPlus className="w-4 h-4" /> Đặt trước tài liệu
                </Link>
                {book.status !== 'Đang mượn' && (
                  <button
                    type="button"
                    onClick={handleToggleMaintenance}
                    className="btn-secondary"
                  >
                    <Wrench className="w-4 h-4" />
                    {book.status === 'Bảo trì' ? 'Mở sẵn sàng lại' : 'Đưa vào bảo trì'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="btn-danger ml-auto"
                >
                  <Trash2 className="w-4 h-4" /> Xóa sách
                </button>
              </div>
            </div>
          </div>

          {/* Circulation & Reservations History */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card-surface p-6 space-y-3">
              <h3 className="text-base font-bold text-slate-900">
                Lịch sử mượn trả ({book.loanHistory?.length ?? 0})
              </h3>
              {!book.loanHistory || book.loanHistory.length === 0 ? (
                <p className="text-sm text-slate-400">
                  Sách chưa có lịch sử lưu thông nào.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {book.loanHistory.map((h) => (
                    <Link
                      key={h.loanId}
                      href={`/loans/${encodeURIComponent(h.loanId)}`}
                      className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:border-blue-300 transition"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {h.readerName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {h.loanId} • Mượn {h.date} • Hạn {h.due}
                        </p>
                      </div>
                      <StatusBadge status={h.status} />
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="card-surface p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">
                  Danh sách đặt trước ({book.reservations?.length ?? 0})
                </h3>
                <Link
                  href="/reservations"
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Quản lý đặt trước
                </Link>
              </div>
              {!book.reservations || book.reservations.length === 0 ? (
                <p className="text-sm text-slate-400">
                  Chưa có bạn đọc nào đặt trước cuốn này.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {book.reservations.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between p-3 rounded-xl border border-slate-200"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {r.readerName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {r.id} • {r.email}
                        </p>
                      </div>
                      <StatusBadge status={r.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RQ-12: Related Books Recommendations */}
          {relatedBooks.length > 0 && (
            <div className="card-surface p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Tài liệu liên quan gợi ý (cùng thể loại / tác giả — RQ-12)
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {relatedBooks.map((rb) => (
                  <Link
                    key={rb.code}
                    href={`/catalog/${encodeURIComponent(rb.code)}`}
                    className="p-3.5 rounded-xl border border-slate-200 hover:border-blue-300 transition flex gap-3"
                  >
                    <div className="w-12 h-16 rounded-lg bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                      {rb.cover ? (
                        <img
                          src={rb.cover}
                          alt={rb.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <BookOpen className="w-4 h-4 text-slate-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[11px] text-slate-500">
                        {rb.code}
                      </p>
                      <p className="text-xs font-bold text-slate-900 line-clamp-2">
                        {rb.title}
                      </p>
                      <div className="mt-1.5">
                        <StatusBadge status={rb.status} />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      <ConfirmModal
        open={confirmOpen}
        title={`Xóa sách ${code}?`}
        description={`Xác nhận xóa cuốn "${book?.title ?? code}" khỏi kho thư viện.`}
        confirmLabel="Xóa sách"
        variant="danger"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </AppShell>
  );
}
