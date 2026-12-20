import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';

export const metadata: Metadata = {
  title: 'LMS Thư Viện THPT - Quản lý Thư viện Trường Trung học Phổ thông',
  description:
    'Hệ thống quản lý kho sách, bản sao vật lý, học sinh THPT, giáo viên, mượn trả và đặt trước tài liệu thư viện.',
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
