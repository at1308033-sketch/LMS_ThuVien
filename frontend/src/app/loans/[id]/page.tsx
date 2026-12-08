'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { api } from '@/services/api';
import type { Loan } from '@/types/lms';

export default function LoanDetailPage() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);
  const [loan, setLoan] = useState<Loan | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getLoanById(id)
      .then(setLoan)
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <AppShell
      title="Chi tiết phiếu mượn"
      subtitle={`Mã phiếu: ${id}`}
      actions={
        <Link href="/loans" className="btn-secondary">
          <ArrowLeft className="w-4 h-4" /> Quay lại
        </Link>
      }
    >
      {loading ? (
        <div className="card-surface p-8 text-center text-slate-400">Đang tải...</div>
      ) : !loan ? (
        <div className="card-surface p-8 text-center text-slate-500">
          Không tìm thấy phiếu mượn {id}.
        </div>
      ) : (
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="card-surface p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-xs font-bold text-blue-600">{loan.id}</p>
                <h2 className="text-xl font-bold text-slate-900">
                  {loan.readerName}
                </h2>
              </div>
              <StatusBadge status={loan.status} />
            </div>

            <div className="grid sm:grid-cols-3 gap-4 pt-2 text-sm">
              <div className="p-3 rounded-xl bg-slate-50">
                <p className="text-xs text-slate-500">Ngày mượn</p>
                <p className="font-semibold text-slate-900">{loan.date}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50">
                <p className="text-xs text-slate-500">Hạn trả</p>
                <p className="font-semibold text-slate-900">{loan.due}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50">
                <p className="text-xs text-slate-500">Số lần gia hạn</p>
                <p className="font-semibold text-slate-900">{loan.renewCount}</p>
              </div>
            </div>
          </div>

          <div className="card-surface p-6 space-y-3">
            <h3 className="text-base font-bold text-slate-900">
              Danh sách sách trong phiếu ({loan.bookDetails?.length ?? loan.books.length})
            </h3>
            <div className="space-y-2.5">
              {(loan.bookDetails || []).map((b) => (
                <Link
                  key={b.code}
                  href={`/catalog/${encodeURIComponent(b.code)}`}
                  className="flex items-center gap-3.5 p-3 rounded-xl border border-slate-200 hover:border-blue-300 transition"
                >
                  <div className="w-10 h-12 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                    {b.cover ? (
                      <img
                        src={b.cover}
                        alt={b.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <BookOpen className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                  <div>
                    <p className="font-mono text-xs text-slate-500">{b.code}</p>
                    <p className="text-sm font-semibold text-slate-900">{b.title}</p>
                    <p className="text-xs text-slate-500">{b.author}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
