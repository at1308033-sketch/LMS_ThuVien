'use client';

import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useToast } from '@/context/ToastContext';
import { api, getErrorMessage } from '@/services/api';
import type { LibraryPolicyRecord } from '@/types/lms';

export default function PoliciesPage() {
  const { showToast } = useToast();
  const [policies, setPolicies] = useState<LibraryPolicyRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      setPolicies(await api.getPolicies());
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateLocal = (
    targetGroup: string,
    field: keyof LibraryPolicyRecord,
    value: number | boolean,
  ) => {
    setPolicies((prev) =>
      prev.map((p) => (p.targetGroup === targetGroup ? { ...p, [field]: value } : p)),
    );
  };

  const handleSave = async (p: LibraryPolicyRecord) => {
    try {
      await api.updatePolicy(p.targetGroup, {
        maxConcurrentBooks: Number(p.maxConcurrentBooks),
        defaultLoanDays: Number(p.defaultLoanDays),
        maxRenewals: Number(p.maxRenewals),
        renewalDays: Number(p.renewalDays),
        reservationHoldDays: Number(p.reservationHoldDays),
        allowOverdueRenewal: p.allowOverdueRenewal,
        damageCompensationRate: Number(p.damageCompensationRate),
      });
      showToast(`Đã lưu chính sách cho nhóm ${p.targetGroupLabel}`, 'success');
      await load();
    } catch (err) {
      showToast(getErrorMessage(err), 'error');
    }
  };

  return (
    <AppShell
      title="Cấu hình Chính sách Thư viện"
      subtitle="Hạn mức mượn, số ngày mượn, gia hạn, giữ chỗ và tỷ lệ bồi thường theo đối tượng THPT (BR-08)"
      requiredPermissions={['policy:manage']}
    >
      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Đang tải chính sách thư viện...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {policies.map((p) => (
            <div key={p.id} className="card-surface p-6 space-y-4">
              <div>
                <span className="text-xs font-mono text-blue-700 font-bold">
                  {p.targetGroup}
                </span>
                <h2 className="text-lg font-bold text-slate-900 mt-0.5">
                  {p.targetGroupLabel}
                </h2>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Số sách giữ tối đa cùng lúc
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={p.maxConcurrentBooks}
                    onChange={(e) =>
                      updateLocal(p.targetGroup, 'maxConcurrentBooks', Number(e.target.value))
                    }
                    className="input-field"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Số ngày mượn
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={p.defaultLoanDays}
                      onChange={(e) =>
                        updateLocal(p.targetGroup, 'defaultLoanDays', Number(e.target.value))
                      }
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Số ngày giữ chỗ
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={14}
                      value={p.reservationHoldDays}
                      onChange={(e) =>
                        updateLocal(p.targetGroup, 'reservationHoldDays', Number(e.target.value))
                      }
                      className="input-field"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Lượt gia hạn tối đa
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={p.maxRenewals}
                      onChange={(e) =>
                        updateLocal(p.targetGroup, 'maxRenewals', Number(e.target.value))
                      }
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Số ngày mỗi lần gia hạn
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={p.renewalDays}
                      onChange={(e) =>
                        updateLocal(p.targetGroup, 'renewalDays', Number(e.target.value))
                      }
                      className="input-field"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Hệ số bồi thường hỏng/mất (x giá bìa)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={5}
                    value={p.damageCompensationRate}
                    onChange={(e) =>
                      updateLocal(
                        p.targetGroup,
                        'damageCompensationRate',
                        Number(e.target.value),
                      )
                    }
                    className="input-field"
                  />
                </div>
                <label className="flex items-center gap-2 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={p.allowOverdueRenewal}
                    onChange={(e) =>
                      updateLocal(p.targetGroup, 'allowOverdueRenewal', e.target.checked)
                    }
                  />
                  <span>Cho phép gia hạn khi phiếu đã quá hạn</span>
                </label>
              </div>

              <button
                type="button"
                onClick={() => handleSave(p)}
                className="btn-primary w-full justify-center"
              >
                <Save className="w-4 h-4" /> Lưu cấu hình
              </button>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
