'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Mail, Phone, User, RefreshCw } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { Supplier } from '@/types/lms';

export default function SupplierDetailPage() {
  const params = useParams<{ id: string }>();
  const { showToast } = useToast();
  const id = decodeURIComponent(params.id);
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSupplier = () => {
    setLoading(true);
    api
      .getSupplierById(id)
      .then(setSupplier)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadSupplier();
  }, [id]);

  const handleToggleStatus = async () => {
    if (!supplier) return;
    const nextStatus =
      supplier.status === 'Đang hợp tác' ? 'Tạm dừng' : 'Đang hợp tác';
    try {
      await api.updateSupplier(supplier.id, { status: nextStatus });
      showToast(`Đã chuyển trạng thái hợp tác sang "${nextStatus}"`, 'success');
      loadSupplier();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppShell
      title="Chi tiết nhà cung cấp"
      subtitle={`Mã đối tác: ${id}`}
      actions={
        <div className="flex items-center gap-2">
          {supplier && (
            <button
              type="button"
              onClick={handleToggleStatus}
              className="btn-secondary"
            >
              <RefreshCw className="w-4 h-4" />
              {supplier.status === 'Đang hợp tác'
                ? 'Tạm dừng hợp tác'
                : 'Kích hoạt hợp tác'}
            </button>
          )}
          <Link href="/suppliers" className="btn-secondary">
            <ArrowLeft className="w-4 h-4" /> Quay lại
          </Link>
        </div>
      }
    >
      {loading ? (
        <div className="card-surface p-8 text-center text-slate-400">Đang tải...</div>
      ) : !supplier ? (
        <div className="card-surface p-8 text-center text-slate-500">
          Không tìm thấy nhà cung cấp {id}.
        </div>
      ) : (
        <div className="space-y-6">
          <div className="card-surface p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-mono text-xs text-slate-500">{supplier.id}</p>
                <h2 className="text-xl font-bold text-slate-900">{supplier.name}</h2>
              </div>
              <StatusBadge status={supplier.status} />
            </div>
            <div className="grid sm:grid-cols-3 gap-4 text-sm text-slate-600">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-blue-600" /> {supplier.contact}
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-blue-600" /> {supplier.phone}
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-blue-600" /> {supplier.email}
              </div>
            </div>
          </div>

          <div className="card-surface p-6 space-y-3">
            <h3 className="text-base font-bold text-slate-900">
              Đầu sách đang liên kết ({supplier.suppliedBooks?.length ?? 0})
            </h3>
            {!supplier.suppliedBooks || supplier.suppliedBooks.length === 0 ? (
              <p className="text-sm text-slate-400">
                Chưa có đầu sách nào được gắn với nhà cung cấp này.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {supplier.suppliedBooks.map((b) => (
                  <Link
                    key={b.code}
                    href={`/catalog/${encodeURIComponent(b.code)}`}
                    className="py-3 flex items-center justify-between hover:bg-slate-50 px-2 rounded-lg"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{b.title}</p>
                      <p className="text-xs text-slate-500">
                        {b.code} • {b.author} • {b.category}
                      </p>
                    </div>
                    <StatusBadge status={b.status} />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
