'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Info, Search } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { Book, Reader } from '@/types/lms';

export default function LoansCreatePage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [readers, setReaders] = useState<Reader[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const addDays = (baseDate: string, days: number) =>
    new Date(new Date(baseDate).getTime() + days * 86400000)
      .toISOString()
      .slice(0, 10);

  const [readerId, setReaderId] = useState('');
  const [selectedBooks, setSelectedBooks] = useState<string[]>([]);
  const [bookSearch, setBookSearch] = useState('');
  const [date, setDate] = useState(today);
  const [due, setDue] = useState(addDays(today, 14));
  const [notes, setNotes] = useState('');

  useEffect(() => {
    Promise.all([api.getReaders(), api.getBooks()]).then(([r, b]) => {
      setReaders(r.filter((x) => x.status === 'Hoạt động'));
      setBooks(b.filter((x) => x.status === 'Sẵn sàng'));
    });
  }, []);

  const selectedReader = readers.find((r) => r.id === readerId);

  const visibleBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.code.toLowerCase().includes(q) ||
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q),
    );
  }, [books, bookSearch]);

  const handleReaderChange = (nextId: string) => {
    setReaderId(nextId);
    const found = readers.find((r) => r.id === nextId);
    if (found?.defaultLoanDays) {
      setDue(addDays(date, found.defaultLoanDays));
    }
  };

  const toggleBook = (code: string) => {
    setSelectedBooks((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!readerId) {
      showToast('Vui lòng chọn độc giả', 'warning');
      return;
    }
    if (selectedBooks.length === 0) {
      showToast('Vui lòng chọn ít nhất 1 cuốn sách', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const created = await api.createLoan({
        readerId,
        date,
        due,
        books: selectedBooks,
        notes: notes || undefined,
      });
      showToast(`Tạo phiếu mượn ${created.id} thành công!`, 'success');
      router.push('/loans');
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể tạo phiếu mượn'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Tạo phiếu mượn sách"
      subtitle="Kiểm tra hạn mức mượn (Borrowing Policy Strategy), nợ phạt và trạng thái sách (State Pattern)"
      actions={
        <Link href="/loans" className="btn-secondary">
          <ArrowLeft className="w-4 h-4" /> Danh sách phiếu
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-6">
        <div className="card-surface p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900">
            1. Thông tin độc giả & thời hạn
          </h3>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Độc giả (chỉ hiện thẻ đang hoạt động) *
            </label>
            <select
              required
              value={readerId}
              onChange={(e) => handleReaderChange(e.target.value)}
              className="input-field"
            >
              <option value="">-- Chọn độc giả --</option>
              {readers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} - {r.name} ({r.card} • {r.type})
                </option>
              ))}
            </select>
          </div>

          {selectedReader && (
            <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 flex items-center gap-2.5 text-xs text-blue-900">
              <Info className="w-4 h-4 text-blue-600 shrink-0" />
              <span>
                Chính sách nhóm <strong>{selectedReader.type}</strong>: mượn tối đa{' '}
                <strong>{selectedReader.maxConcurrentBooks ?? 5} cuốn</strong> cùng
                lúc, thời hạn chuẩn{' '}
                <strong>{selectedReader.defaultLoanDays ?? 14} ngày</strong> (đã tự
                động điền hạn trả).
              </span>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ngày mượn *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (selectedReader?.defaultLoanDays) {
                    setDue(addDays(e.target.value, selectedReader.defaultLoanDays));
                  }
                }}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Hạn trả *
              </label>
              <input
                type="date"
                required
                value={due}
                onChange={(e) => setDue(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ghi chú
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Tình trạng sách khi bàn giao..."
              className="input-field"
            />
          </div>
        </div>

        <div className="card-surface p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-900">
              2. Chọn sách mượn ({selectedBooks.length} cuốn đã chọn)
            </h3>
            <span className="text-xs text-slate-500">
              {books.length} đầu sách sẵn sàng
            </span>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={bookSearch}
              onChange={(e) => setBookSearch(e.target.value)}
              placeholder="Lọc nhanh sách sẵn sàng theo mã, tên sách, tác giả..."
              className="input-field pl-11"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
            {visibleBooks.map((book) => {
              const checked = selectedBooks.includes(book.code);
              return (
                <button
                  key={book.code}
                  type="button"
                  onClick={() => toggleBook(book.code)}
                  className={`text-left p-3 rounded-xl border transition flex items-start gap-3 ${
                    checked
                      ? 'border-blue-500 bg-blue-50/70'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      checked ? 'text-blue-600' : 'text-slate-300'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-mono font-bold text-slate-600">
                      {book.code}
                    </p>
                    <p className="text-sm font-semibold text-slate-900 line-clamp-1">
                      {book.title}
                    </p>
                    <p className="text-xs text-slate-500 truncate">{book.author}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Link href="/loans" className="btn-secondary">
              Hủy
            </Link>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting ? 'Đang lập phiếu...' : 'Xác nhận tạo phiếu mượn'}
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
}
