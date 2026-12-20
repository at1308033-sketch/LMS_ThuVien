'use client';

import React, { useEffect, useState } from 'react';
import { Plus, RotateCcw, Search } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { BookCopyRecord, CatalogBook } from '@/types/lms';

export default function InventoryPage() {
  const { showToast } = useToast();
  const [copies, setCopies] = useState<BookCopyRecord[]>([]);
  const [books, setBooks] = useState<CatalogBook[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);

  const [bookId, setBookId] = useState('');
  const [quantity, setQuantity] = useState('2');
  const [shelfLocation, setShelfLocation] = useState('Kệ A1');
  const [acquisitionSource, setAcquisitionSource] = useState('Ngân sách nhà trường');
  const [unitPrice, setUnitPrice] = useState('70000');

  const loadData = async () => {
    setLoading(true);
    try {
      const [copyList, bookRes] = await Promise.all([
        api.getCopies({ status: statusFilter || undefined, q: q || undefined }),
        api.searchBooks({ limit: 100 }),
      ]);
      setCopies(copyList);
      setBooks(bookRes.items);
      if (!bookId && bookRes.items[0]) setBookId(bookRes.items[0].id);
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddCopies = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.addCopies({
        bookId,
        quantity: Number(quantity),
        shelfLocation,
        acquisitionSource,
        unitPrice: unitPrice ? Number(unitPrice) : undefined,
      });
      showToast(`Đã nhập thêm ${res.addedCount} bản sao vật lý!`, 'success');
      setShowAdd(false);
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  const handleRestore = async (id: string) => {
    try {
      await api.restoreDamagedCopy(id);
      showToast('Đã phục hồi bản sao từ Hư hỏng sang Sẵn sàng', 'success');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppShell
      title="Kho Bản sao Sách (BookCopy Inventory)"
      subtitle="Theo dõi mã định danh từng cuốn, vị trí kệ, tình trạng vật lý và 5 trạng thái lưu thông"
      requiredPermissions={['inventory:manage']}
      actions={
        <button type="button" onClick={() => setShowAdd(true)} className="btn-primary">
          <Plus className="w-4 h-4" /> Nhập bản sao mới
        </button>
      }
    >
      <div className="space-y-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadData();
          }}
          className="card-surface p-4 grid sm:grid-cols-4 gap-3"
        >
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm theo mã bản sao (CP-...), kệ, tên sách..."
              className="input-field !pl-10"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="AVAILABLE">AVAILABLE (Sẵn sàng)</option>
            <option value="RESERVED">RESERVED (Giữ chỗ)</option>
            <option value="BORROWED">BORROWED (Đang mượn)</option>
            <option value="DAMAGED">DAMAGED (Hư hỏng)</option>
            <option value="LOST">LOST (Mất)</option>
          </select>
          <button type="submit" className="btn-primary justify-center">
            Lọc bản sao
          </button>
        </form>

        <div className="card-surface overflow-hidden">
          {loading ? (
            <p className="p-8 text-center text-sm text-slate-500">Đang tải danh sách bản sao...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Mã bản sao</th>
                    <th className="py-3 px-4">Đầu sách</th>
                    <th className="py-3 px-4">Kệ / Nguồn nhập</th>
                    <th className="py-3 px-4">Tình trạng vật lý</th>
                    <th className="py-3 px-4">Trạng thái</th>
                    <th className="py-3 px-4">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {copies.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 px-4 font-mono text-xs font-bold text-slate-900">
                        {c.copyCode}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium">{c.bookTitle}</p>
                        <p className="text-xs text-slate-400">{c.categoryName}</p>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p>{c.shelfLocation ?? '-'}</p>
                        <p className="text-slate-400">{c.acquisitionSource ?? '-'}</p>
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={c.condition} />
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={c.status} />
                      </td>
                      <td className="py-3 px-4">
                        {c.status === 'DAMAGED' && (
                          <button
                            type="button"
                            onClick={() => handleRestore(c.id)}
                            className="btn-secondary !py-1.5 !px-2.5 text-xs"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Phục hồi sẵn sàng
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="card-surface w-full max-w-md p-6 space-y-4">
            <h2 className="font-bold text-lg">Nhập thêm bản sao vật lý</h2>
            <form onSubmit={handleAddCopies} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Đầu sách *</label>
                <select
                  value={bookId}
                  onChange={(e) => setBookId(e.target.value)}
                  className="input-field"
                >
                  {books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Số lượng bản sao</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Đơn giá (VNĐ)</label>
                  <input
                    type="number"
                    min={0}
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Vị trí kệ</label>
                <input
                  type="text"
                  value={shelfLocation}
                  onChange={(e) => setShelfLocation(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Nguồn nhập</label>
                <input
                  type="text"
                  value={acquisitionSource}
                  onChange={(e) => setAcquisitionSource(e.target.value)}
                  className="input-field"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="btn-secondary"
                >
                  Hủy
                </button>
                <button type="submit" className="btn-primary">
                  Tạo bản sao
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
