'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function HomePage() {
  const router = useRouter();
  const { user, loading, getHomeRoute } = useAuth();

  useEffect(() => {
    if (!loading) {
      router.replace(getHomeRoute(user));
    }
  }, [loading, user, router, getHomeRoute]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
      Đang điều hướng vào hệ thống Thư viện Trường học...
    </div>
  );
}
