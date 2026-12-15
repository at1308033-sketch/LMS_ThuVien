'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  Search,
  Sparkles,
  CalendarClock,
  BookmarkPlus,
  LogOut,
  CreditCard,
  XCircle,
  KeyRound,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { StatusBadge } from '@/components/StatusBadge';
import { api, getErrorMessage } from '@/services/api';
import type { Book } from '@/types/lms';

export default function ReaderPortalPage() {
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'catalog' | 'loans' | 'reservations'>('catalog');
  const [overview, setOverview] = useState<any>(null);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('Tất cả');
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [pwForm, setPwForm] = useState({ current: '', newPass: '' });
  const [savingPw, setSavingPw] = useState(false);

  const isPortalUser = user?.role === 'reader' || user?.role === 'student';

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    } else if (!authLoading && user && !isPortalUser) {
      router.replace('/dashboard');
    }
  }, [authLoading, user, isPortalUser, router]);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [me, recs, b] = await Promise.all([
        api.getPortalMe(),
        api.getPortalRecommendations(),
        api.getBooks({
          q: q || undefined,
          category: category !== 'Tất cả' ? category : undefined,
        }),
      ]);
      setOverview(me);
      setRecommendations(recs);
      setBooks(b);
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể tải dữ liệu Cổng Độc Giả'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isPortalUser) {
      loadAll();
    }
  }, [user, isPortalUser, category]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const b = await api.getBooks({
      q: q || undefined,
      category: category !== 'Tất cả' ? category : undefined,
    });
    setBooks(b);
  };

  const handleReserve = async (code: string) => {
    setBusyKey(code);
    try {
      const res = await api.portalReserveBook(code);
      showToast(res.message, 'success');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRenew = async (loanId: string) => {
    setBusyKey(loanId);
    try {
      const days = overview?.reader?.typeEnum === 'LECTURER' ? 15 : 7;
      const res = await api.portalRenewLoan(loanId, days);
      showToast(res.message, 'success');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCancelRes = async (resId: string) => {
    setBusyKey(resId);
    try {
      const res = await api.portalCancelReservation(resId);
      showToast(res.message, 'success');
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.newPass.length < 6) {
      showToast('Mật khẩu mới tối thiểu 6 ký tự', 'error');
      return;
    }
    setSavingPw(true);
    try {
      const res = await api.changePassword(pwForm.current, pwForm.newPass);
      showToast(res.message, 'success');
      setPwModalOpen(false);
      setPwForm({ current: '', newPass: '' });
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSavingPw(false);
    }
  };

  if (authLoading || !user || !isPortalUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-10 h-10 rounded-full border-4 border-blue-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Portal Navbar */}
      <header className="sticky top-0 z-30 bg-[#0F172A] text-white border-b border-slate-800 px-4 sm:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-sm sm:text-base">
              Cổng Sinh Viên & Độc Giả — LMS Thư Viện
            </h1>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              Tra cứu trực tuyến • Đặt trước • Tự gia hạn • Gợi ý học liệu thông minh
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold">{user.name}</p>
            <p className="text-[11px] text-slate-400">
              {user.readerCard}
              {user.studentCode ? ` • MSSV ${user.studentCode}` : ''} •{' '}
              {user.readerType || 'Sinh viên'}
            </p>
          </div>
          {user.role === 'student' && (
            <button
              type="button"
              onClick={() => setPwModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition"
            >
              <KeyRound className="w-3.5 h-3.5" /> Đổi mật khẩu
            </button>
          )}
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition"
          >
            <LogOut className="w-3.5 h-3.5" /> Đăng xuất
          </button>
        </div>
      </header>

      {pwModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="card-surface w-full max-w-sm p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Đổi mật khẩu tài khoản Sinh viên
            </h3>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mật khẩu hiện tại
                </label>
                <input
                  type="password"
                  required
                  value={pwForm.current}
                  onChange={(e) => setPwForm({ ...pwForm, current: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mật khẩu mới (≥ 6 ký tự)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwForm.newPass}
                  onChange={(e) => setPwForm({ ...pwForm, newPass: e.target.value })}
                  className="input-field"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPwModalOpen(false)}
                  className="btn-secondary"
                >
                  Hủy
                </button>
                <button type="submit" disabled={savingPw} className="btn-primary">
                  {savingPw ? 'Đang lưu...' : 'Cập nhật'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <main className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Reader Info & Quota Banner */}
        {overview?.reader && (
          <div className="card-surface p-6 grid md:grid-cols-4 gap-4 items-center">
            <div className="md:col-span-1 flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white text-lg font-bold flex items-center justify-center shrink-0">
                {overview.reader.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-slate-900 truncate">
                  {overview.reader.name}
                </p>
                <p className="text-xs text-slate-500 flex items-center gap-1">
                  <CreditCard className="w-3.5 h-3.5" /> {overview.reader.card}
                  {overview.reader.studentCode ? ` • ${overview.reader.studentCode}` : ''}
                </p>
                {overview.reader.faculty && (
                  <p className="text-[11px] text-blue-600 flex items-center gap-1 mt-0.5">
                    <GraduationCap className="w-3 h-3" /> {overview.reader.faculty}
                  </p>
                )}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50">
              <p className="text-xs text-slate-500">Hạn mức sách đang mượn</p>
              <p className="text-lg font-bold text-slate-900">
                {overview.reader.currentlyBorrowedBooks} /{' '}
                {overview.reader.maxConcurrentBooks} cuốn
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50">
              <p className="text-xs text-slate-500">Nhóm & Thời hạn chuẩn</p>
              <p className="text-lg font-bold text-blue-700">
                {overview.reader.type} ({overview.reader.defaultLoanDays} ngày)
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50">
              <p className="text-xs text-slate-500">Tiền phạt chưa thanh toán</p>
              <p
                className={`text-lg font-bold ${
                  overview.reader.unpaidFinesTotal > 0
                    ? 'text-rose-600'
                    : 'text-emerald-600'
                }`}
              >
                {overview.reader.unpaidFinesTotal.toLocaleString('vi-VN')} đ
              </p>
            </div>
          </div>
        )}

        {/* Personalized Recommendations (RQ-12) */}
        {recommendations.length > 0 && (
          <div className="card-surface p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" /> Gợi ý tài liệu dành
              riêng cho bạn (RQ-12)
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
              {recommendations.map((b) => (
                <div
                  key={b.code}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/40 flex flex-col justify-between space-y-2.5"
                >
                  <div>
                    <div className="aspect-[4/3] rounded-lg bg-slate-100 overflow-hidden mb-2 flex items-center justify-center">
                      {b.cover ? (
                        <img
                          src={b.cover}
                          alt={b.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <BookOpen className="w-6 h-6 text-slate-300" />
                      )}
                    </div>
                    <p className="text-xs font-bold text-slate-900 line-clamp-2">
                      {b.title}
                    </p>
                    <p className="text-[11px] text-blue-600 mt-1">{b.reason}</p>
                  </div>
                  <button
                    type="button"
                    disabled={busyKey === b.code}
                    onClick={() => handleReserve(b.code)}
                    className="btn-secondary py-1.5 text-xs w-full"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" /> Đặt trước
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Portal Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'catalog', label: `Tra cứu & Đặt trước (${books.length})` },
            {
              key: 'loans',
              label: `Sách của tôi & Gia hạn (${overview?.loans?.length ?? 0})`,
            },
            {
              key: 'reservations',
              label: `Đặt trước & Phạt (${(overview?.reservations?.length ?? 0) + (overview?.fines?.length ?? 0)})`,
            },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as any)}
              className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition ${
                tab === t.key
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="card-surface p-10 text-center text-slate-400">
            Đang tải dữ liệu...
          </div>
        ) : tab === 'catalog' ? (
          <div className="space-y-5">
            <form
              onSubmit={handleSearch}
              className="card-surface p-4 flex flex-col sm:flex-row gap-3"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Tìm kiếm theo tên sách, tác giả, mã sách..."
                  className="input-field pl-11"
                />
              </div>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="input-field sm:w-48"
              >
                <option value="Tất cả">Tất cả thể loại</option>
                <option value="Kỹ thuật">Kỹ thuật</option>
                <option value="Khoa học">Khoa học</option>
                <option value="Văn học">Văn học</option>
                <option value="Lịch sử">Lịch sử</option>
                <option value="Nghệ thuật">Nghệ thuật</option>
                <option value="Ngoại ngữ">Ngoại ngữ</option>
                <option value="Kỹ năng mềm">Kỹ năng mềm</option>
              </select>
              <button type="submit" className="btn-primary">
                Tìm kiếm
              </button>
            </form>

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
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="font-mono text-[11px] font-bold text-slate-500">
                          {book.code}
                        </span>
                        <StatusBadge status={book.status} />
                      </div>
                      <p className="text-sm font-bold text-slate-900 line-clamp-2">
                        {book.title}
                      </p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {book.author}
                      </p>
                      {book.status === 'Đang mượn' && book.expectedReturnDate && (
                        <p className="text-[11px] font-semibold text-amber-700 mt-1">
                          Dự kiến trả: {book.expectedReturnDate}
                        </p>
                      )}
                    </div>
                    <div className="pt-2 flex justify-end">
                      {book.status !== 'Bảo trì' && (
                        <button
                          type="button"
                          disabled={busyKey === book.code}
                          onClick={() => handleReserve(book.code)}
                          className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5" /> Đặt trước
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : tab === 'loans' ? (
          <div className="card-surface p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Phiếu mượn của tôi & Tự gia hạn trực tuyến (UC-04 AF-2)
            </h3>
            {!overview?.loans || overview.loans.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">
                Bạn chưa có phiếu mượn nào.
              </p>
            ) : (
              <div className="space-y-3">
                {overview.loans.map((loan: any) => (
                  <div
                    key={loan.id}
                    className="p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs font-bold text-blue-600">
                          {loan.id}
                        </span>
                        <StatusBadge status={loan.status} />
                        <span className="text-xs text-slate-500">
                          Đã gia hạn: {loan.renewCount}/2 lần
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900">
                        {loan.books
                          .map((b: any) => `${b.title} (${b.code})`)
                          .join(', ')}
                      </p>
                      <p className="text-xs text-slate-500">
                        Ngày mượn: {loan.date} • Hạn trả: <strong>{loan.due}</strong>
                      </p>
                    </div>
                    {loan.status === 'Đang mượn' && (
                      <button
                        type="button"
                        disabled={busyKey === loan.id}
                        onClick={() => handleRenew(loan.id)}
                        className="btn-primary text-xs shrink-0"
                      >
                        <CalendarClock className="w-4 h-4" />
                        Gia hạn thêm{' '}
                        {overview?.reader?.typeEnum === 'LECTURER' ? '15' : '7'} ngày
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card-surface p-6 space-y-3">
              <h3 className="text-base font-bold text-slate-900">
                Phiếu đặt trước của tôi ({overview?.reservations?.length ?? 0})
              </h3>
              {!overview?.reservations || overview.reservations.length === 0 ? (
                <p className="text-sm text-slate-400">Chưa có phiếu đặt trước.</p>
              ) : (
                <div className="space-y-2.5">
                  {overview.reservations.map((r: any) => (
                    <div
                      key={r.id}
                      className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {r.bookTitle}
                        </p>
                        <p className="text-xs text-slate-500">
                          {r.id} • {r.bookCode}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={r.status} />
                        {(r.status === 'Chờ nhận' || r.status === 'Đã thông báo') && (
                          <button
                            type="button"
                            disabled={busyKey === r.id}
                            onClick={() => handleCancelRes(r.id)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                            title="Hủy đặt trước"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card-surface p-6 space-y-3">
              <h3 className="text-base font-bold text-slate-900">
                Lịch sử tiền phạt ({overview?.fines?.length ?? 0})
              </h3>
              {!overview?.fines || overview.fines.length === 0 ? (
                <p className="text-sm text-emerald-600">
                  Bạn không có khoản phạt nào.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {overview.fines.map((f: any) => (
                    <div
                      key={f.id}
                      className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {f.amount.toLocaleString('vi-VN')} đ
                        </p>
                        <p className="text-xs text-slate-600">{f.reason}</p>
                        <p className="text-[11px] text-slate-400">
                          {f.id} • {f.date}
                        </p>
                      </div>
                      <StatusBadge status={f.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
