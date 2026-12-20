'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

export default function PortalRedirectPage() {
  const router = useRouter();
  const { user, loading, getHomeRoute } = useAuth();

  useEffect(() => {
    if (!loading) {
      router.replace(getHomeRoute(user));
    }
  }, [loading, user, router, getHomeRoute]);

  return null;
}
