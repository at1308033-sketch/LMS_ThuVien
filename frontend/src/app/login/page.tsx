'use client';

import React, { useState } from 'react';
import { BookOpen, Lock, Mail, ArrowRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/services/api';

export default function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const [email, setEmail] = useState('admin@library.vn');
  const [password, setPassword] = useState('admin123');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(email, password);
      showToast('Đăng nhập thành công!', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Email hoặc mật khẩu không đúng'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-[#0F172A] text-white p-12 relative overflow-hidden">
        <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-blue-600/20 blur-3xl" />
        <div className="absolute -left-24 -bottom-24 w-96 h-96 rounded-full bg-indigo-500/20 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-600/30">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-bold text-lg">LMS Thư Viện</h1>
            <p className="text-xs text-slate-400">
              Hệ thống Quản lý Thư viện Hướng Đối Tượng
            </p>
          </div>
        </div>

        <div className="relative space-y-6 max-w-md">
          <span className="inline-flex px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold border border-blue-500/30">
            Next.js + NestJS + NeonDB (PostgreSQL)
          </span>
          <h2 className="text-4xl font-bold leading-tight">
            Quản trị thư viện hiện đại, chuẩn kiến trúc SOLID & Design Patterns.
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            Phục dựng trọn vẹn nghiệp vụ quản lý sách, độc giả, lưu thông mượn/trả/gia hạn,
            tính phạt tự động theo Strategy Pattern, quản lý vòng đời trạng thái bằng State
            Pattern và ghi nhật ký tự động qua Observer Pattern.
          </p>
        </div>

        <p className="relative text-xs text-slate-500">
          Đồ án môn Thiết kế Phần mềm Hướng Đối Tượng — HCMUTE
        </p>
      </div>

      {/* Right Login Form */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md card-surface p-8 space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl font-bold text-slate-900">Đăng nhập hệ thống</h2>
            <p className="text-sm text-slate-500">
              Sử dụng tài khoản Quản trị viên hoặc Thủ thư để tiếp tục
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email đăng nhập
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field pl-11"
                  placeholder="admin@library.vn"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pl-11"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3"
            >
              {submitting ? 'Đang xác thực...' : 'Đăng nhập'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-4 border-t border-slate-100 space-y-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Tài khoản seed mẫu
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setEmail('admin@library.vn');
                  setPassword('admin123');
                }}
                className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 transition"
              >
                <p className="text-xs font-bold text-slate-800">Admin</p>
                <p className="text-[11px] text-slate-500 truncate">admin@library.vn</p>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('librarian@library.vn');
                  setPassword('123456');
                }}
                className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/50 transition"
              >
                <p className="text-xs font-bold text-slate-800">Thủ thư</p>
                <p className="text-[11px] text-slate-500 truncate">
                  librarian@library.vn
                </p>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
