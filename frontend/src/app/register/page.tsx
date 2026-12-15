'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  User,
  Mail,
  Lock,
  Phone,
  IdCard,
  Building2,
  ArrowRight,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { getErrorMessage } from '@/services/api';

const FACULTIES = [
  'Công nghệ Thông tin',
  'Điện - Điện tử',
  'Cơ khí Chế tạo máy',
  'Kinh tế',
  'Xây dựng',
  'Ngoại ngữ',
  'Khoa học Ứng dụng',
];

export default function RegisterPage() {
  const { registerStudent } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    name: '',
    studentCode: '',
    faculty: 'Công nghệ Thông tin',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 6) {
      showToast('Mật khẩu tối thiểu 6 ký tự', 'error');
      return;
    }
    if (form.password !== form.confirmPassword) {
      showToast('Mật khẩu xác nhận không khớp', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const created = await registerStudent({
        name: form.name,
        email: form.email,
        password: form.password,
        phone: form.phone,
        studentCode: form.studentCode || undefined,
        faculty: form.faculty || undefined,
      });
      showToast(
        `Đăng ký thành công! Số thẻ thư viện của bạn là ${created.readerCard}`,
        'success',
      );
    } catch (err) {
      showToast(getErrorMessage(err, 'Không thể đăng ký tài khoản sinh viên'), 'error');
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
            <h1 className="font-bold text-lg">LMS Thư Viện Đại Học</h1>
            <p className="text-xs text-slate-400">
              Hệ thống Quản lý Thư viện Hướng Đối Tượng (OOAD)
            </p>
          </div>
        </div>

        <div className="relative space-y-6 max-w-md">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 text-xs font-semibold border border-blue-500/30">
            <GraduationCap className="w-3.5 h-3.5" /> Dành cho Sinh viên Đại học
          </span>
          <h2 className="text-4xl font-bold leading-tight">
            Đăng ký tài khoản Sinh viên & nhận thẻ thư viện điện tử ngay.
          </h2>
          <ul className="space-y-2.5 text-sm text-slate-300">
            <li>• Tự động cấp mã thẻ thư viện <span className="font-mono text-blue-300">LIB-2026-XXX</span> qua Factory Pattern.</li>
            <li>• Hạn mức Sinh viên: mượn tối đa <strong>5 cuốn / 14 ngày</strong> theo BorrowingPolicy Strategy.</li>
            <li>• Tra cứu sách, đặt trước trực tuyến, tự gia hạn và nhận gợi ý học liệu cá nhân hóa.</li>
          </ul>
        </div>

        <p className="relative text-xs text-slate-500">
          Đồ án môn Thiết kế Hệ thống Hướng Đối Tượng — HCMUTE
        </p>
      </div>

      {/* Right Register Form */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-lg card-surface p-8 space-y-5">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold text-slate-900">
              Đăng ký tài khoản Sinh viên
            </h2>
            <p className="text-sm text-slate-500">
              Hệ thống tự động liên kết tài khoản đăng nhập với thẻ thư viện Sinh viên
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Họ và tên sinh viên *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="input-field pl-11"
                    placeholder="Nguyễn Văn Minh"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mã số sinh viên (MSSV)
                </label>
                <div className="relative">
                  <IdCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={form.studentCode}
                    onChange={(e) =>
                      setForm({ ...form, studentCode: e.target.value })
                    }
                    className="input-field pl-11 font-mono"
                    placeholder="22110447"
                  />
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Khoa / Ngành học
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={form.faculty}
                    onChange={(e) => setForm({ ...form, faculty: e.target.value })}
                    className="input-field pl-11"
                  >
                    {FACULTIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Số điện thoại *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input-field pl-11"
                    placeholder="0909123456"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email sinh viên *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-field pl-11"
                  placeholder="22110447@student.hcmute.edu.vn"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mật khẩu * (≥ 6 ký tự)
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) =>
                      setForm({ ...form, password: e.target.value })
                    }
                    className="input-field pl-11"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Xác nhận mật khẩu *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={form.confirmPassword}
                    onChange={(e) =>
                      setForm({ ...form, confirmPassword: e.target.value })
                    }
                    className="input-field pl-11"
                    placeholder="••••••••"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3"
            >
              {submitting
                ? 'Đang khởi tạo tài khoản & cấp thẻ...'
                : 'Đăng ký Sinh viên & Vào Cổng'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-center text-xs text-slate-500 pt-2 border-t border-slate-100">
            Đã có tài khoản?{' '}
            <Link
              href="/login"
              className="font-semibold text-blue-600 hover:underline"
            >
              Quay lại Đăng nhập
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
