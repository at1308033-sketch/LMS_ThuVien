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
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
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
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Tất cả');
  const [statusFilter, setStatusFilter] = useState('Tất cả');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [coverFile, setCoverFile] = useState<File | null>(null);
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
    try {
      const [b, s] = await Promise.all([api.getBooks(), api.getSuppliers()]);
      setBooks(b);
      setSuppliers(s);
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể tải danh mục sách'), 'error');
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

  const openCreateModal = () => {
    setEditingCode(null);
    setCoverFile(null);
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

  const handleDelete = async (code: string) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa sách ${code}?`)) return;
    try {
      await api.deleteBook(code);
      showToast(`Đã xóa sách ${code}`, 'success');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể xóa sách'), 'error');
    }
  };

  return (
    <AppShell
      title="Quản lý danh mục sách"
      subtitle={`Hiện có ${books.length} đầu sách trong kho thư viện`}
      actions={
        <button type="button" onClick={openCreateModal} className="btn-primary">
          <Plus className="w-4 h-4" /> Thêm sách mới
        </button>
      }
    >
      <div className="space-y-5">
        {/* Filters */}
        <div className="card-surface p-4 flex flex-col md:flex-row gap-3">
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
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="input-field md:w-48"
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
            className="input-field md:w-44"
          >
            <option value="Tất cả">Tất cả trạng thái</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {/* Table */}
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
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                      Đang tải dữ liệu...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                      Không tìm thấy sách phù hợp.
                    </td>
                  </tr>
                ) : (
                  filtered.map((book) => (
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
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          <Link
                            href={`/catalog/${encodeURIComponent(book.code)}/reserve`}
                            className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                            title="Đặt trước"
                          >
                            <BookmarkPlus className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEditModal(book)}
                            className="p-2 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                            title="Chỉnh sửa"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(book.code)}
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                            title="Xóa"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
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
                  Ảnh bìa (tối đa 3MB)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                  className="input-field py-2"
                />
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
    </AppShell>
  );
}
