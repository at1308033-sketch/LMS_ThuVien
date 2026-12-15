'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Search,
  BookOpen,
  ClipboardList,
  Users,
  Banknote,
  Truck,
  Bell,
  BarChart3,
  ShieldCheck,
  BookmarkCheck,
  UserCog,
  DatabaseBackup,
  PlusCircle,
  RotateCcw,
  CalendarClock,
  PieChart,
  UserCircle,
  KeyRound,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/services/api';

const mainMenu = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Tra cứu tài liệu', href: '/search', icon: Search },
  { label: 'Quản lý sách', href: '/catalog', icon: BookOpen },
  { label: 'Mượn trả', href: '/loans', icon: ClipboardList },
  { label: 'Đặt trước sách', href: '/reservations', icon: BookmarkCheck },
  { label: 'Độc giả', href: '/readers', icon: Users },
  { label: 'Tiền phạt', href: '/fines', icon: Banknote },
  { label: 'Nhà cung cấp', href: '/suppliers', icon: Truck },
  { label: 'Thông báo', href: '/notifications', icon: Bell },
  { label: 'Báo cáo', href: '/reports', icon: BarChart3 },
  { label: 'Audit Log', href: '/audit-log', icon: ShieldCheck },
  { label: 'Người dùng (Admin)', href: '/users', icon: UserCog, adminOnly: true },
  {
    label: 'Sao lưu & Khôi phục',
    href: '/system',
    icon: DatabaseBackup,
    adminOnly: true,
  },
];

const loanSubmenu = [
  { label: 'Tạo phiếu mượn', href: '/loans/create', icon: PlusCircle },
  { label: 'Trả sách', href: '/loans/return', icon: RotateCcw },
  { label: 'Gia hạn sách', href: '/loans/renew', icon: CalendarClock },
];

const reportSubmenu = [
  { label: 'Biểu đồ thống kê', href: '/reports/charts', icon: PieChart },
];

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (
      !loading &&
      (user?.role === 'reader' || user?.role === 'student')
    ) {
      router.replace('/portal');
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user || user.role === 'reader' || user.role === 'student') return;
    let active = true;
    const refreshUnread = () => {
      api
        .getNotifications()
        .then((list) => {
          if (active) setUnreadCount(list.filter((n) => !n.isRead).length);
        })
        .catch(() => {});
    };

    // Fetch once on initial mount per session instead of firing on every route click
    const lastFetched = Number(sessionStorage.getItem('lms_notif_ts') || '0');
    const cachedUnread = sessionStorage.getItem('lms_notif_unread');
    if (cachedUnread !== null && Date.now() - lastFetched < 60000) {
      setUnreadCount(Number(cachedUnread));
    } else {
      api
        .getNotifications()
        .then((list) => {
          const count = list.filter((n) => !n.isRead).length;
          sessionStorage.setItem('lms_notif_unread', String(count));
          sessionStorage.setItem('lms_notif_ts', String(Date.now()));
          if (active) setUnreadCount(count);
        })
        .catch(() => {});
    }

    const onUpdate = () => {
      sessionStorage.removeItem('lms_notif_ts');
      refreshUnread();
    };
    window.addEventListener('lms:notifications-updated', onUpdate);
    return () => {
      active = false;
      window.removeEventListener('lms:notifications-updated', onUpdate);
    };
  }, [user]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-blue-600 border-t-transparent animate-spin" />
          <p className="text-sm text-slate-500 font-medium">
            Đang kiểm tra phiên đăng nhập...
          </p>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F172A] text-slate-300">
      <div className="p-6 flex items-center justify-between border-b border-slate-800/80">
        <Link href="/dashboard" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-lg shadow-blue-600/30">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-white font-bold text-base leading-tight">
              LMS Thư Viện
            </h1>
            <p className="text-[10px] uppercase tracking-widest text-slate-400">
              OOAD Admin Console
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden text-slate-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {mainMenu
          .filter((item) => !item.adminOnly || user.role === 'admin')
          .map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <div key={item.href}>
              <Link
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1">{item.label}</span>
                {item.href === '/notifications' && unreadCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-500 text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>

              {item.href === '/loans' && pathname.startsWith('/loans') && (
                <div className="mt-1 ml-6 pl-3 border-l border-slate-700 space-y-1">
                  {loanSubmenu.map((sub) => {
                    const SubIcon = sub.icon;
                    const subActive = pathname === sub.href;
                    return (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition ${
                          subActive
                            ? 'bg-white/15 text-white'
                            : 'text-slate-400 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <SubIcon className="w-3.5 h-3.5" />
                        <span>{sub.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}

              {item.href === '/reports' && pathname.startsWith('/reports') && (
                <div className="mt-1 ml-6 pl-3 border-l border-slate-700 space-y-1">
                  {reportSubmenu.map((sub) => {
                    const SubIcon = sub.icon;
                    const subActive = pathname === sub.href;
                    return (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition ${
                          subActive
                            ? 'bg-white/15 text-white'
                            : 'text-slate-400 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <SubIcon className="w-3.5 h-3.5" />
                        <span>{sub.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800/80 text-xs text-slate-400">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-white font-semibold truncate">{user.name}</p>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">
              {user.role}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-40 print:hidden">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex print:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-full z-10">{sidebarContent}</aside>
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 lg:pl-64 print:pl-0 flex flex-col min-h-screen min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900 truncate">{title}</h2>
              {subtitle && (
                <p className="text-xs text-slate-500 truncate hidden sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {actions}
            <Link
              href="/notifications"
              className="relative p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition"
              title="Thông báo"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500" />
              )}
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 transition"
              >
                <div className="w-8 h-8 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <span className="hidden md:block text-sm font-semibold text-slate-700 max-w-[140px] truncate">
                  {user.name}
                </span>
              </button>

              {profileMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setProfileMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl border border-slate-200 shadow-lg py-1.5 z-20">
                    <div className="px-3.5 py-2 border-b border-slate-100">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {user.name}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {user.email}
                      </p>
                    </div>
                    <Link
                      href="/profile"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <UserCircle className="w-4 h-4" /> Hồ sơ cá nhân
                    </Link>
                    <Link
                      href="/change-password"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <KeyRound className="w-4 h-4" /> Đổi mật khẩu
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="w-4 h-4" /> Đăng xuất
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>
    </div>
  );
}
