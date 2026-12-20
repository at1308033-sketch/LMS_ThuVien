'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Lock, Mail } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/services/api';

const QUICK_ACCOUNTS = [
  { label: 'Quản trị viên', email: 'admin@schoollib.vn', pass: 'admin123' },
  { label: 'Thủ thư', email: 'librarian@schoollib.vn', pass: '123456' },
  { label: 'Giáo viên', email: 'teacher@schoollib.vn', pass: '123456' },
  { label: 'Học sinh Lớp 10A1', email: 'student.10a1@schoollib.vn', pass: '123456' },
  { label: 'Học sinh Lớp 12A1', email: 'student.12a1@schoollib.vn', pass: '123456' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const [identifier, setIdentifier] = useState('admin@schoollib.vn');
  const [password, setPassword] = useState('admin123');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(identifier, password);
      showToast('Đăng nhập thành công!', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Tài khoản hoặc mật khẩu không đúng'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50">
      <div className="hidden lg:flex flex-col justify-between bg-[#0F172A] text-white p-12 relative overflow-hidden">
        <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute -left-24 -bottom-24 w-96 h-96 rounded-full bg-sky-500/20 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/30">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-bold text-lg">Thư viện Trường THPT</h1>
            <p className="text-xs text-slate-400">
              Hệ thống Quản lý Thư viện Trung học Phổ thông
            </p>
          </div>
        </div>

        <div className="relative space-y-5 max-w-md">
          <h2 className="text-4xl font-bold leading-tight">
            Đồng hành cùng văn hóa đọc và học tập bậc THPT.
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            Hỗ trợ 4 vai trò đăng nhập thống nhất: Quản trị viên cấu hình năm
            học, lớp học Khối 10-12 và chính sách, Thủ thư vận hành từng bản sao
            sách &amp; quầy mượn trả, Giáo viên và Học sinh THPT tra cứu, đặt
            mượn và gia hạn trực tuyến.
          </p>
        </div>

        <p className="relative text-xs text-slate-500">
          High School Library Management System (THPT)
        </p>
      </div>

      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md card-surface p-8 space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold text-slate-900">Đăng nhập hệ thống</h2>
            <p className="text-sm text-slate-500">
              Sử dụng tài khoản nhà trường được Quản trị viên cấp phép
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-identifier"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Email hoặc tên đăng nhập
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-identifier"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="nhap.email@schoollib.vn"
                  className="input-field !pl-10"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="input-field !pl-10"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Quên mật khẩu?
              </Link>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full justify-center"
            >
              {submitting ? 'Đang xác thực...' : 'Đăng nhập'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Chọn nhanh tài khoản mẫu kiểm thử 4 vai trò
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setIdentifier(acc.email);
                    setPassword(acc.pass);
                  }}
                  className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-700 transition"
                >
                  {acc.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
