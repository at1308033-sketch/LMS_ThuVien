'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Archive, Eye, Plus, Search } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type {
  AuthorRecord,
  CatalogBook,
  CategoryRecord,
  PublisherRecord,
} from '@/types/lms';

export default function CatalogManagementPage() {
  const { showToast } = useToast();
  const [books, setBooks] = useState<CatalogBook[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>([]);
  const [authors, setAuthors] = useState<AuthorRecord[]>([]);
  const [publishers, setPublishers] = useState<PublisherRecord[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [title, setTitle] = useState('');
  const [isbn, setIsbn] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [publisherId, setPublisherId] = useState('');
  const [authorId, setAuthorId] = useState('');
  const [publishYear, setPublishYear] = useState('2024');
  const [gradeMin, setGradeMin] = useState('10');
  const [gradeMax, setGradeMax] = useState('12');
  const [description, setDescription] = useState('');

  const loadAll = async (keyword = q) => {
    setLoading(true);
    try {
      const [bookRes, cats, auths, pubs] = await Promise.all([
        api.searchBooks({ q: keyword || undefined, limit: 100 }),
        api.getCategories(),
        api.getAuthors(),
        api.getPublishers(),
      ]);
      setBooks(bookRes.items);
      setCategories(cats);
      setAuthors(auths);
      setPublishers(pubs);
      if (!categoryId && cats[0]) setCategoryId(cats[0].id);
      if (!authorId && auths[0]) setAuthorId(auths[0].id);
      if (!publisherId && pubs[0]) setPublisherId(pubs[0].id);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll('');
  }, []);

  const handleCreateBook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createBook({
        title,
        isbn: isbn || undefined,
        categoryId,
        publisherId: publisherId || undefined,
        authorIds: [authorId],
        publishYear: publishYear ? Number(publishYear) : undefined,
        recommendedGradeMin: Number(gradeMin),
        recommendedGradeMax: Number(gradeMax),
        description: description || undefined,
      });
      showToast('Đã thêm đầu sách mới. Bạn có thể nhập bản sao ở Kho bản sao!', 'success');
      setShowModal(false);
      setTitle('');
      setIsbn('');
      setDescription('');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleArchive = async (book: CatalogBook) => {
    try {
      await api.archiveBook(book.id);
      showToast(`Đã ẩn đầu sách "${book.title}"`, 'success');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppShell
      title="Quản lý Đầu sách & Danh mục"
      subtitle="Quản lý thông tin thư mục Book tách biệt hoàn toàn khỏi từng bản sao vật lý BookCopy"
      requiredPermissions={['catalog:manage']}
      actions={
        <button type="button" onClick={() => setShowModal(true)} className="btn-primary">
          <Plus className="w-4 h-4" /> Thêm đầu sách
        </button>
      }
    >
      <div className="space-y-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadAll(q);
          }}
          className="card-surface p-4 flex flex-wrap gap-3"
        >
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm theo tên đầu sách, tác giả, ISBN..."
              className="input-field !pl-10"
            />
          </div>
          <button type="submit" className="btn-primary">
            Lọc danh mục
          </button>
        </form>

        <div className="card-surface overflow-hidden">
          {loading ? (
            <p className="p-8 text-center text-sm text-slate-500">Đang tải danh mục...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Nhan đề &amp; ISBN</th>
                    <th className="py-3 px-4">Tác giả / NXB</th>
                    <th className="py-3 px-4">Thể loại</th>
                    <th className="py-3 px-4">Khối khuyến nghị</th>
                    <th className="py-3 px-4">Bản sao (Sẵn sàng / Tổng)</th>
                    <th className="py-3 px-4">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {books.map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">{b.title}</p>
                        <p className="text-xs text-slate-400 font-mono">{b.isbn ?? 'Chưa gắn ISBN'}</p>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p>{b.authors.map((a) => a.name).join(', ')}</p>
                        <p className="text-slate-400">{b.publisherName ?? '-'}</p>
                      </td>
                      <td className="py-3 px-4 text-xs">{b.categoryName}</td>
                      <td className="py-3 px-4 text-xs">
                        Khối {b.recommendedGradeMin ?? 10} - {b.recommendedGradeMax ?? 12}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        <span className="text-emerald-700">{b.availableCopies}</span> /{' '}
                        <span className="text-slate-700">{b.totalCopies}</span>
                      </td>
                      <td className="py-3 px-4 flex items-center gap-2">
                        <Link
                          href={`/catalog/${b.id}`}
                          className="btn-secondary !py-1.5 !px-2.5 text-xs"
                        >
                          <Eye className="w-3.5 h-3.5" /> Chi tiết
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleArchive(b)}
                          className="inline-flex items-center gap-1 text-xs text-rose-600 hover:underline px-2 py-1"
                        >
                          <Archive className="w-3.5 h-3.5" /> Ẩn
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="card-surface w-full max-w-lg p-6 space-y-4">
            <h2 className="font-bold text-lg text-slate-900">Thêm đầu sách mới</h2>
            <form onSubmit={handleCreateBook} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Nhan đề *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="input-field"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">ISBN</label>
                  <input
                    type="text"
                    value={isbn}
                    onChange={(e) => setIsbn(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Năm xuất bản</label>
                  <input
                    type="number"
                    value={publishYear}
                    onChange={(e) => setPublishYear(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Thể loại *</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="input-field"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Tác giả *</label>
                  <select
                    value={authorId}
                    onChange={(e) => setAuthorId(e.target.value)}
                    className="input-field"
                  >
                    {authors.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Nhà xuất bản</label>
                  <select
                    value={publisherId}
                    onChange={(e) => setPublisherId(e.target.value)}
                    className="input-field"
                  >
                    <option value="">Không chọn</option>
                    {publishers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Từ khối (10-12)</label>
                  <input
                    type="number"
                    min={10}
                    max={12}
                    value={gradeMin}
                    onChange={(e) => setGradeMin(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Đến khối (10-12)</label>
                  <input
                    type="number"
                    min={10}
                    max={12}
                    value={gradeMax}
                    onChange={(e) => setGradeMax(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Mô tả ngắn</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="input-field"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn-secondary"
                >
                  Hủy
                </button>
                <button type="submit" className="btn-primary">
                  Lưu đầu sách
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
