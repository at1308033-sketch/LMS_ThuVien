'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, BookOpen, BookmarkPlus } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { api } from '@/services/api';
import type { Book } from '@/types/lms';

export default function SearchDocumentPage() {
  const [books, setBooks] = useState<Book[]>([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('Tất cả');
  const [status, setStatus] = useState('Tất cả');
  const [loading, setLoading] = useState(true);

  const runSearch = () => {
    setLoading(true);
    api
      .getBooks({
        q: q || undefined,
        category: category !== 'Tất cả' ? category : undefined,
        status: status !== 'Tất cả' ? status : undefined,
      })
      .then(setBooks)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    runSearch();
  }, [category, status]);

  return (
    <AppShell
      title="Tra cứu tài liệu"
      subtitle="Tìm kiếm nhanh sách trong thư viện theo từ khóa, thể loại và tình trạng sẵn sàng"
    >
      <div className="space-y-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="card-surface p-5 grid md:grid-cols-12 gap-3"
        >
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Nhập tên sách, tác giả, mã sách..."
              className="input-field pl-11"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="input-field md:col-span-2"
          >
            <option value="Tất cả">Mọi thể loại</option>
            <option value="Kỹ thuật">Kỹ thuật</option>
            <option value="Khoa học">Khoa học</option>
            <option value="Văn học">Văn học</option>
            <option value="Lịch sử">Lịch sử</option>
            <option value="Nghệ thuật">Nghệ thuật</option>
            <option value="Ngoại ngữ">Ngoại ngữ</option>
            <option value="Kỹ năng mềm">Kỹ năng mềm</option>
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="input-field md:col-span-2"
          >
            <option value="Tất cả">Mọi trạng thái</option>
            <option value="Sẵn sàng">Sẵn sàng</option>
            <option value="Đang mượn">Đang mượn</option>
            <option value="Bảo trì">Bảo trì</option>
          </select>
          <button type="submit" className="btn-primary md:col-span-2">
            Tìm kiếm
          </button>
        </form>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="card-surface h-40 animate-pulse bg-slate-100" />
            ))}
          </div>
        ) : books.length === 0 ? (
          <div className="card-surface p-10 text-center text-slate-400">
            Không tìm thấy tài liệu phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {books.map((book) => (
              <div
                key={book.code}
                className="card-surface p-4 flex gap-4 hover:border-blue-300 transition"
              >
                <div className="w-20 h-28 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                  {book.cover ? (
                    <img
                      src={book.cover}
                      alt={book.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <BookOpen className="w-6 h-6 text-slate-300" />
                  )}
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono text-[11px] font-bold text-slate-500">
                        {book.code}
                      </span>
                      <StatusBadge status={book.status} />
                    </div>
                    <Link
                      href={`/catalog/${encodeURIComponent(book.code)}`}
                      className="text-sm font-bold text-slate-900 hover:text-blue-600 line-clamp-2"
                    >
                      {book.title}
                    </Link>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {book.author}
                    </p>
                    {book.status === 'Đang mượn' && book.expectedReturnDate && (
                      <p className="text-[11px] font-semibold text-amber-700 mt-1">
                        Dự kiến trả: {book.expectedReturnDate}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-[11px] text-slate-500">{book.category}</span>
                    <Link
                      href={`/catalog/${encodeURIComponent(book.code)}/reserve`}
                      className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" /> Đặt trước
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
