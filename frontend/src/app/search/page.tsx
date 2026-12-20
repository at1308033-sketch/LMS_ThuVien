'use client';

import React, { useEffect, useState } from 'react';
import { BookPlus, CheckCircle2, Search as SearchIcon } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { CatalogBook, CategoryRecord } from '@/types/lms';

export default function SearchCatalogPage() {
  const { user, hasPermission } = useAuth();
  const { showToast } = useToast();
  const [books, setBooks] = useState<CatalogBook[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [q, setQ] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [requestingId, setRequestingId] = useState<string | null>(null);

  const canBorrowRequest = hasPermission('borrow-request:create');
  const isPrimary = user?.roles.includes('STUDENT') && user.educationLevel === 'PRIMARY';

  const loadBooks = async (overrideGrade?: string) => {
    setLoading(true);
    try {
      const g = overrideGrade !== undefined ? overrideGrade : gradeLevel;
      const res = await api.searchBooks({
        q: q || undefined,
        categoryId: categoryId || undefined,
        gradeLevel: g ? Number(g) : undefined,
        availableOnly: availableOnly || undefined,
        limit: 40,
      });
      setBooks(res.items);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.all([
      api.getCategories(),
      api.searchBooks({ limit: 40 }),
    ])
      .then(([cats, catalog]) => {
        setCategories(cats);
        setBooks(catalog.items);
      })
      .catch((err) => showToast(getErrorMessage(err), 'error'))
      .finally(() => setLoading(false));
  }, []);

  const handleRequestBorrow = async (book: CatalogBook) => {
    setRequestingId(book.id);
    try {
      await api.createBorrowRequest([book.id], `Đặt mượn đầu sách: ${book.title}`);
      showToast(`Đã gửi yêu cầu mượn "${book.title}". Chờ thủ thư duyệt!`, 'success');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setRequestingId(null);
    }
  };

  return (
    <AppShell
      title={isPrimary ? 'Kho sách hay cho em' : 'Tra cứu danh mục sách'}
      subtitle={
        isPrimary
          ? 'Chọn cuốn sách em thích và bấm Mượn sách để nhờ thầy/cô thủ thư giữ chỗ'
          : 'Tìm kiếm theo nhan đề, tác giả, thể loại, khối lớp khuyến nghị và kiểm tra bản sao sẵn sàng'
      }
      requiredPermissions={['catalog:read']}
    >
      <div className="space-y-6">
        {/* Search & Filters */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadBooks();
          }}
          className={`card-surface p-4 grid gap-3 ${
            isPrimary ? 'md:grid-cols-3' : 'md:grid-cols-5'
          }`}
        >
          <div className="relative md:col-span-2">
            <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={
                isPrimary
                  ? 'Tìm tên sách hoặc tên tác giả...'
                  : 'Tìm theo nhan đề, tác giả, ISBN...'
              }
              className="input-field !pl-10"
            />
          </div>

          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="input-field"
          >
            <option value="">Tất cả thể loại</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {!isPrimary && (
            <select
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value)}
              className="input-field"
            >
              <option value="">Tất cả khối lớp (1-9)</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((g) => (
                <option key={g} value={g}>
                  Khối {g} ({g <= 5 ? 'Tiểu học' : 'THCS'})
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-2">
            {!isPrimary && (
              <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Còn sách
              </label>
            )}
            <button type="submit" className="btn-primary w-full justify-center">
              Tìm kiếm
            </button>
          </div>
        </form>

        {/* Results */}
        {loading ? (
          <div className="card-surface p-10 text-center text-sm text-slate-500">
            Đang tìm kiếm sách trong thư viện...
          </div>
        ) : books.length === 0 ? (
          <div className="card-surface p-10 text-center text-sm text-slate-500">
            Không tìm thấy đầu sách phù hợp với từ khóa hiện tại.
          </div>
        ) : (
          <div
            className={`grid gap-5 ${
              isPrimary
                ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
            }`}
          >
            {books.map((book) => {
              const hasAvailable = book.availableCopies > 0;
              return (
                <div
                  key={book.id}
                  className={`card-surface overflow-hidden flex flex-col justify-between transition hover:shadow-md ${
                    isPrimary ? 'border-2 border-sky-100' : ''
                  }`}
                >
                  <div>
                    <div className="h-44 bg-slate-100 relative overflow-hidden">
                      {book.coverUrl ? (
                        <img
                          src={book.coverUrl}
                          alt={book.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                          Chưa có ảnh bìa
                        </div>
                      )}
                      <span
                        className={`absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full text-xs font-bold shadow-sm ${
                          hasAvailable
                            ? 'bg-emerald-600 text-white'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {hasAvailable
                          ? `Còn ${book.availableCopies} cuốn`
                          : 'Tạm hết bản sao'}
                      </span>
                    </div>

                    <div className="p-4 space-y-2">
                      <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700">
                        {book.categoryName}
                      </span>
                      <h3
                        className={`font-bold text-slate-900 line-clamp-2 ${
                          isPrimary ? 'text-base' : 'text-sm'
                        }`}
                      >
                        {book.title}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Tác giả: {book.authors.map((a) => a.name).join(', ')}
                      </p>
                      {(book.recommendedGradeMin || book.recommendedGradeMax) && (
                        <p className="text-[11px] text-slate-500">
                          Phù hợp: Khối {book.recommendedGradeMin ?? 1} -{' '}
                          {book.recommendedGradeMax ?? 9}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500">
                      Tổng kho: {book.totalCopies} bản
                    </span>
                    {canBorrowRequest ? (
                      <button
                        type="button"
                        disabled={!hasAvailable || requestingId === book.id}
                        onClick={() => handleRequestBorrow(book)}
                        className="btn-primary !py-2 !px-3 text-xs"
                      >
                        <BookPlus className="w-3.5 h-3.5" />
                        {requestingId === book.id ? 'Đang gửi...' : 'Gửi yêu cầu mượn'}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Sẵn sàng: {book.availableCopies}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
