'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldAlert,
  UserCircle,
  UserCog,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/services/api';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
  roles?: string[];
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Tổng quan', href: '/dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'LIBRARIAN'] },
  { label: 'Cổng Học sinh', href: '/portal/student', icon: GraduationCap, roles: ['STUDENT'] },
  { label: 'Cổng Giáo viên', href: '/portal/teacher', icon: BookOpen, roles: ['TEACHER'] },
  { label: 'Tra cứu sách', href: '/search', icon: Search, permission: 'catalog:read' },
  { label: 'Đầu sách & Danh mục', href: '/catalog', icon: BookOpen, permission: 'catalog:manage' },
  { label: 'Kho bản sao sách', href: '/inventory', icon: Layers, permission: 'inventory:manage' },
  { label: 'Yêu cầu mượn sách', href: '/borrow-requests', icon: ClipboardCheck, permission: 'borrow-request:review' },
  { label: 'Quầy giao / trả / gia hạn', href: '/circulation', icon: ArrowLeftRight, permission: 'circulation:checkout' },
  { label: 'Học vụ (Lớp, HS, GV)', href: '/academic', icon: GraduationCap, permission: 'academic:manage' },
  { label: 'Chính sách thư viện', href: '/policies', icon: Settings, permission: 'policy:manage' },
  { label: 'Tài khoản & RBAC', href: '/users', icon: UserCog, permission: 'user:manage' },
  { label: 'Báo cáo thống kê', href: '/reports', icon: BarChart3, permission: 'report:read' },
  { label: 'Nhật ký hệ thống', href: '/audit-log', icon: ShieldAlert, permission: 'audit:read' },
  { label: 'Thông báo', href: '/notifications', icon: Bell, permission: 'notification:read-own' },
];

export function AppShell({
  title,
  subtitle,
  actions,
  requiredPermissions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  requiredPermissions?: string[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout, hasPermission, hasRole, getHomeRoute } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (!loading && user && requiredPermissions?.length) {
      const allowed = requiredPermissions.some((p) => user.permissions.includes(p));
      if (!allowed) {
        router.replace(getHomeRoute(user));
      }
    }
  }, [loading, user, requiredPermissions, router, getHomeRoute]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api
      .getNotifications()
      .then((res) => {
        if (active) setUnreadCount(res.unreadCount);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, pathname]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Đang tải không gian làm việc...
      </div>
    );
  }

  const visibleMenu = NAV_ITEMS.filter((item) => {
    if (item.roles && !item.roles.some((r) => hasRole(r))) return false;
    if (item.permission && !hasPermission(item.permission)) return false;
    return true;
  });

  const isPrimaryStudent =
    hasRole('STUDENT') && user.educationLevel === 'PRIMARY';

  const roleBadgeText = hasRole('ADMIN')
    ? 'Quản trị viên'
    : hasRole('LIBRARIAN')
      ? 'Thủ thư'
      : hasRole('TEACHER')
        ? 'Giáo viên'
        : user.educationLevel === 'PRIMARY'
          ? `Học sinh Tiểu học (${user.className ?? ''})`
          : `Học sinh THCS (${user.className ?? ''})`;

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0F172A] text-white z-30">
        <div className="flex items-center gap-3 px-5 h-16 border-b border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center font-bold text-white shadow">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-sm truncate">Thư viện Trường học</p>
            <p className="text-[11px] text-slate-400 truncate">Tiểu học & THCS</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleMenu.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== '/dashboard' &&
                item.href !== '/portal/student' &&
                item.href !== '/portal/teacher' &&
                pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.href === '/notifications' && unreadCount > 0 && (
                  <span className="ml-2 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-500 text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-1">
          <Link
            href="/profile"
            className="flex items-center gap-3 px-3 py-2 rounded-xl text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <UserCircle className="w-4 h-4 shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold text-white truncate">{user.fullName}</p>
              <p className="text-[11px] text-slate-400 truncate">{roleBadgeText}</p>
            </div>
          </Link>
          <div className="grid grid-cols-2 gap-1 pt-1">
            <Link
              href="/change-password"
              className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-800"
            >
              <KeyRound className="w-3.5 h-3.5" /> Đổi MK
            </Link>
            <button
              type="button"
              onClick={logout}
              className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs text-rose-300 hover:bg-rose-950/60"
            >
              <LogOut className="w-3.5 h-3.5" /> Đăng xuất
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#0F172A] text-white flex flex-col h-full p-4 z-10">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <span className="font-bold text-sm">Thư viện Trường học</span>
              <button
                type="button"
                aria-label="Đóng menu"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto py-3 space-y-1">
              {visibleMenu.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-200 hover:bg-slate-800"
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={logout}
              className="mt-2 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-600/20 text-rose-300 text-sm font-medium"
            >
              <LogOut className="w-4 h-4" /> Đăng xuất
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header
          className={`sticky top-0 z-20 border-b backdrop-blur px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 ${
            isPrimaryStudent
              ? 'bg-sky-50/95 border-sky-200'
              : 'bg-white/95 border-slate-200'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Mở menu điều hướng"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 bg-white text-slate-700"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-slate-500 truncate">{subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">{actions}</div>
        </header>

        <main className="flex-1 w-full p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
