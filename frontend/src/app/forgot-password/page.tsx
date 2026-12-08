'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('admin@library.vn');
  const [otp, setOtp] = useState('');
  const [challengeToken, setChallengeToken] = useState<string | undefined>(undefined);
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.forgotPassword(email);
      showToast(res.message, 'success');
      if (res.challengeToken) setChallengeToken(res.challengeToken);
      if (res.demoOtp) setDemoOtp(res.demoOtp);
      setStep('reset');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass !== confirmPass) {
      showToast('Mật khẩu xác nhận không khớp', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.resetPassword(email, otp, newPass, challengeToken);
      showToast(res.message, 'success');
      router.push('/login');
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md card-surface p-8 space-y-6">
        <div className="space-y-1.5">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại đăng nhập
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            Khôi phục mật khẩu (OTP)
          </h1>
          <p className="text-sm text-slate-500">
            {step === 'request'
              ? 'Nhập email tài khoản nhân sự để nhận mã OTP 6 chữ số (UC-01 AF-1)'
              : 'Nhập mã OTP vừa nhận và thiết lập mật khẩu mới'}
          </p>
        </div>

        {step === 'request' ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email tài khoản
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
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3"
            >
              {submitting ? 'Đang gửi mã OTP...' : 'Gửi mã OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            {demoOtp && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                <strong>Mã OTP thử nghiệm (chưa cấu hình SMTP):</strong>{' '}
                <span className="font-mono text-base font-bold tracking-widest ml-1">
                  {demoOtp}
                </span>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mã OTP (6 chữ số)
              </label>
              <div className="relative">
                <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="input-field pl-11 font-mono tracking-widest"
                  placeholder="123456"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mật khẩu mới (tối thiểu 6 ký tự)
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="input-field pl-11"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Xác nhận mật khẩu mới
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                className="input-field"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3"
            >
              {submitting ? 'Đang đặt lại...' : 'Xác nhận đặt lại mật khẩu'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
