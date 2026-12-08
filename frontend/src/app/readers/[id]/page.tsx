'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Mail, Phone, CreditCard, User } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { api } from '@/services/api';
import type { Reader } from '@/types/lms';

export default function ReaderDetailPage() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);
  const [reader, setReader] = useState<Reader | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getReaderById(id)
      .then(setReader)
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <AppShell
      title="Hồ sơ độc giả"
      subtitle={`Mã độc giả: ${id}`}
      actions={
        <Link href="/readers" className="btn-secondary">
          <ArrowLeft className="w-4 h-4" /> Quay lại
        </Link>
      }
    >
      {loading ? (
        <div className="card-surface p-8 text-center text-slate-400">
          Đang tải hồ sơ...
        </div>
      ) : !reader ? (
        <div className="card-surface p-8 text-center text-slate-500">
          Không tìm thấy độc giả {id}.
        </div>
      ) : (
        <div className="space-y-6">
          <div className="card-surface p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white text-2xl font-bold flex items-center justify-center">
                {reader.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-xl font-bold text-slate-900">{reader.name}</h2>
                  <StatusBadge status={reader.status} />
                </div>
                <p className="text-sm text-slate-500 mt-0.5">{reader.type}</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4 text-sm">
              <div className="flex items-center gap-2 text-slate-600">
                <CreditCard className="w-4 h-4 text-blue-600" /> {reader.card}
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <Phone className="w-4 h-4 text-blue-600" /> {reader.phone}
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <Mail className="w-4 h-4 text-blue-600" /> {reader.email}
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            {/* Loans history */}
            <div className="card-surface p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <User className="w-4 h-4 text-blue-600" /> Lịch sử mượn sách (
                {reader.loans?.length ?? 0})
              </h3>
              {!reader.loans || reader.loans.length === 0 ? (
                <p className="text-sm text-slate-400">Chưa có phiếu mượn nào.</p>
              ) : (
                <div className="space-y-3">
                  {reader.loans.map((loan) => (
                    <Link
                      key={loan.id}
                      href={`/loans/${encodeURIComponent(loan.id)}`}
                      className="block p-4 rounded-xl border border-slate-200 hover:border-blue-300 transition"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-mono text-xs font-bold text-blue-600">
                          {loan.id}
                        </span>
                        <StatusBadge status={loan.status} />
                      </div>
                      <p className="text-xs text-slate-600">
                        Sách: {(loan.bookTitles || loan.books).join(', ')}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Mượn: {loan.date} • Hạn trả: {loan.due}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Fines history */}
            <div className="card-surface p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Lịch sử tiền phạt ({reader.fines?.length ?? 0})
              </h3>
              {!reader.fines || reader.fines.length === 0 ? (
                <p className="text-sm text-slate-400">Không có khoản phạt nào.</p>
              ) : (
                <div className="space-y-3">
                  {reader.fines.map((fine) => (
                    <div
                      key={fine.id}
                      className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {fine.amount.toLocaleString('vi-VN')} đ
                        </p>
                        <p className="text-xs text-slate-600">{fine.reason}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {fine.id} • {fine.date}
                        </p>
                      </div>
                      <StatusBadge status={fine.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
