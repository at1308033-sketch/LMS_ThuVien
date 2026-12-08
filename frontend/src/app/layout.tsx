import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';

export const metadata: Metadata = {
  title: 'LMS Thư Viện — Hệ thống Quản lý Thư viện',
  description:
    'Hệ thống Quản lý Thư viện hiện đại (Next.js + NestJS + NeonDB) cho môn Thiết kế Hệ thống Hướng Đối Tượng',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body className="antialiased">
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
