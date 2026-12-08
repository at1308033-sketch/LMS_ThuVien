'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Eye,
  BookmarkPlus,
  X,
  BookOpen,
  LayoutGrid,
  List,
  RotateCcw,
  Download,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { ConfirmModal } from '@/components/ConfirmModal';
import { ErrorState } from '@/components/ErrorState';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { Book, Supplier } from '@/types/lms';

const CATEGORIES = [
  'Kỹ thuật',
  'Khoa học',
  'Văn học',
  'Lịch sử',
  'Nghệ thuật',
  'Ngoại ngữ',
  'Kỹ năng mềm',
];

const STATUSES = ['Sẵn sàng', 'Đang mượn', 'Bảo trì'];

export default function CatalogPage() {
  const { showToast } = useToast();
  const [books, setBooks] = useState<Book[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Tất cả');
  const [statusFilter, setStatusFilter] = useState('Tất cả');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Book | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [form, setForm] = useState({
    code: '',
    title: '',
    author: '',
    category: 'Kỹ thuật',
    status: 'Sẵn sàng',
    publishYear: '2024',
    supplierId: '',
    description: '',
  });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [b, s] = await Promise.all([api.getBooks(), api.getSuppliers()]);
      setBooks(b);
      setSuppliers(s);
    } catch (err) {
      setError(getErrorMessage(err, 'Không thể tải danh mục sách'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return books.filter((b) => {
      const matchesQ =
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q);
      const matchesCat =
        categoryFilter === 'Tất cả' || b.category === categoryFilter;
      const matchesStatus =
        statusFilter === 'Tất cả' || b.status === statusFilter;
      return matchesQ && matchesCat && matchesStatus;
    });
  }, [books, query, categoryFilter, statusFilter]);

  const hasFilters =
    query.trim() !== '' || categoryFilter !== 'Tất cả' || statusFilter !== 'Tất cả';

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage]);

  useEffect(() => {
    setPage(1);
  }, [query, categoryFilter, statusFilter]);

  const exportCsv = () => {
    const header = ['Mã sách', 'Tên sách', 'Tác giả', 'Thể loại', 'Năm XB', 'Trạng thái'];
    const rows = filtered.map((b) => [
      b.code,
      `"${b.title.replace(/"/g, '""')}"`,
      `"${b.author.replace(/"/g, '""')}"`,
      b.category,
      b.publishYear ?? '',
      b.status,
    ]);
    const csv = '\uFEFF' + [header, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `danh-muc-sach-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openCreateModal = () => {
    setEditingCode(null);
    setCoverFile(null);
    setCoverPreview(null);
    setForm({
      code: `BK-${Math.floor(1000 + Math.random() * 9000)}`,
      title: '',
      author: '',
      category: 'Kỹ thuật',
      status: 'Sẵn sàng',
      publishYear: '2024',
      supplierId: suppliers[0]?.id || '',
      description: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (book: Book) => {
    setEditingCode(book.code);
    setCoverFile(null);
    setCoverPreview(book.cover || null);
    setForm({
      code: book.code,
      title: book.title,
      author: book.author,
      category: book.category,
      status: book.status,
      publishYear: book.publishYear ? String(book.publishYear) : '',
      supplierId: book.supplierId || '',
      description: book.description || '',
    });
    setModalOpen(true);
  };

  const handleFileChange = (file: File | null) => {
    setCoverFile(file);
    if (file) {
      const reader = new FileReader();
      reader.onload = () => setCoverPreview(String(reader.result || ''));
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      if (!editingCode) fd.append('code', form.code);
      fd.append('title', form.title);
      fd.append('author', form.author);
      fd.append('category', form.category);
      fd.append('status', form.status);
      if (form.publishYear) fd.append('publishYear', form.publishYear);
      if (form.supplierId) fd.append('supplierId', form.supplierId);
      if (form.description) fd.append('description', form.description);
      if (coverFile) fd.append('cover', coverFile);

      if (editingCode) {
        await api.updateBook(editingCode, fd);
        showToast(`Đã cập nhật sách ${editingCode}`, 'success');
      } else {
        await api.createBook(fd);
        showToast(`Đã thêm sách mới ${form.code}`, 'success');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err, 'Lỗi lưu thông tin sách'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteBook(deleteTarget.code);
      showToast(`Đã xóa sách ${deleteTarget.code}`, 'success');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể xóa sách'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell
      title="Quản lý danh mục sách"
      subtitle={`Hiển thị ${filtered.length} / ${books.length} đầu sách trong kho thư viện`}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="btn-secondary hidden sm:inline-flex"
          >
            <Download className="w-4 h-4" /> Xuất CSV
          </button>
          <button type="button" onClick={openCreateModal} className="btn-primary">
            <Plus className="w-4 h-4" /> Thêm sách mới
          </button>
        </div>
      }
    >
      {error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : (
        <div className="space-y-5">
          {/* Filters & View Mode Switch */}
          <div className="card-surface p-4 flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm theo mã sách, tiêu đề, tác giả..."
                className="input-field pl-11"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="input-field sm:w-44"
              >
                <option value="Tất cả">Tất cả thể loại</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="input-field sm:w-40"
              >
                <option value="Tất cả">Tất cả trạng thái</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              {hasFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setCategoryFilter('Tất cả');
                    setStatusFilter('Tất cả');
                  }}
                  className="btn-secondary py-2 px-3 text-xs"
                  title="Xóa bộ lọc"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Đặt lại
                </button>
              )}

              <div className="flex items-center rounded-xl border border-slate-200 p-1 bg-slate-50 ml-auto">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  aria-label="Chế độ bảng"
                  className={`p-1.5 rounded-lg transition ${
                    viewMode === 'table'
                      ? 'bg-white text-blue-600 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Chế độ lưới"
                  className={`p-1.5 rounded-lg transition ${
                    viewMode === 'grid'
                      ? 'bg-white text-blue-600 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="card-surface p-10 text-center text-slate-400">
              Đang tải danh mục sách...
            </div>
          ) : filtered.length === 0 ? (
            <div className="card-surface p-10 text-center text-slate-400">
              Không tìm thấy sách phù hợp với bộ lọc hiện tại.
            </div>
          ) : viewMode === 'table' ? (
            <div className="card-surface overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Sách</th>
                      <th className="px-5 py-3.5">Mã sách</th>
                      <th className="px-5 py-3.5">Thể loại</th>
                      <th className="px-5 py-3.5">Trạng thái</th>
                      <th className="px-5 py-3.5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginated.map((book) => (
                      <tr key={book.code} className="hover:bg-slate-50/70 transition">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3.5">
                            <div className="w-11 h-14 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                              {book.cover ? (
                                <img
                                  src={book.cover}
                                  alt={book.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <BookOpen className="w-5 h-5 text-slate-400" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <Link
                                href={`/catalog/${encodeURIComponent(book.code)}`}
                                className="font-semibold text-slate-900 hover:text-blue-600 line-clamp-1"
                              >
                                {book.title}
                              </Link>
                              <p className="text-xs text-slate-500 truncate">
                                {book.author}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-700">
                          {book.code}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{book.category}</td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={book.status} />
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              href={`/catalog/${encodeURIComponent(book.code)}`}
                              className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                              title="Xem chi tiết"
                              aria-label={`Xem ${book.code}`}
                            >
                              <Eye className="w-4 h-4" />
                            </Link>
                            <Link
                              href={`/catalog/${encodeURIComponent(book.code)}/reserve`}
                              className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                              title="Đặt trước"
                              aria-label={`Đặt trước ${book.code}`}
                            >
                              <BookmarkPlus className="w-4 h-4" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => openEditModal(book)}
                              className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                              title="Chỉnh sửa"
                              aria-label={`Sửa ${book.code}`}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(book)}
                              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                              title="Xóa"
                              aria-label={`Xóa ${book.code}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
              {paginated.map((book) => (
                <div
                  key={book.code}
                  className="card-surface overflow-hidden flex flex-col hover:border-blue-300 hover:shadow-md transition"
                >
                  <Link
                    href={`/catalog/${encodeURIComponent(book.code)}`}
                    className="aspect-[4/3] bg-slate-100 relative overflow-hidden flex items-center justify-center"
                  >
                    {book.cover ? (
                      <img
                        src={book.cover}
                        alt={book.title}
                        className="w-full h-full object-cover hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <BookOpen className="w-10 h-10 text-slate-300" />
                    )}
                    <div className="absolute top-2.5 right-2.5">
                      <StatusBadge status={book.status} />
                    </div>
                  </Link>
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <p className="font-mono text-[11px] font-bold text-slate-500">
                        {book.code} • {book.category}
                      </p>
                      <Link
                        href={`/catalog/${encodeURIComponent(book.code)}`}
                        className="text-sm font-bold text-slate-900 hover:text-blue-600 line-clamp-2 mt-0.5"
                      >
                        {book.title}
                      </Link>
                      <p className="text-xs text-slate-500 truncate mt-1">
                        {book.author}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <Link
                        href={`/catalog/${encodeURIComponent(book.code)}/reserve`}
                        className="text-xs font-semibold text-blue-600 hover:underline"
                      >
                        Đặt trước
                      </Link>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(book)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                          title="Chỉnh sửa"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(book)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                          title="Xóa"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && filtered.length > pageSize && (
            <div className="card-surface px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <span>
                Trang <strong>{currentPage}</strong> / <strong>{totalPages}</strong>{' '}
                (hiển thị {(currentPage - 1) * pageSize + 1}–
                {Math.min(currentPage * pageSize, filtered.length)} trên tổng{' '}
                {filtered.length} đầu sách)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Trước
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  Sau <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {editingCode ? `Cập nhật sách ${editingCode}` : 'Thêm đầu sách mới'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mã sách *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!!editingCode}
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="input-field disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Trạng thái
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="input-field"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tên sách *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tác giả *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.author}
                    onChange={(e) => setForm({ ...form, author: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Thể loại
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="input-field"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Năm xuất bản
                  </label>
                  <input
                    type="number"
                    value={form.publishYear}
                    onChange={(e) =>
                      setForm({ ...form, publishYear: e.target.value })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nhà cung cấp
                  </label>
                  <select
                    value={form.supplierId}
                    onChange={(e) =>
                      setForm({ ...form, supplierId: e.target.value })
                    }
                    className="input-field"
                  >
                    <option value="">-- Không chọn --</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mô tả ngắn
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className="input-field"
                  placeholder="Tóm tắt nội dung hoặc vị trí kệ sách..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ảnh bìa (jpg/png/webp, tối đa 2MB)
                </label>
                <div className="flex items-center gap-4">
                  <div className="w-14 h-18 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                    {coverPreview ? (
                      <img
                        src={coverPreview}
                        alt="Xem trước ảnh bìa"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <BookOpen className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                    className="input-field py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary"
                >
                  Hủy
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Đang lưu...' : 'Lưu thông tin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!deleteTarget}
        title={`Xóa sách ${deleteTarget?.code ?? ''}?`}
        description={`Bạn có chắc muốn xóa cuốn "${deleteTarget?.title ?? ''}" khỏi danh mục? Thao tác này không thể hoàn tác.`}
        confirmLabel="Xóa sách"
        variant="danger"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
