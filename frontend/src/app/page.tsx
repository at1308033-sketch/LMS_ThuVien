'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('lms_token');
    const rawUser = localStorage.getItem('lms_user');
    if (!token || !rawUser) {
      router.replace('/login');
      return;
    }
    try {
      const user = JSON.parse(rawUser);
      router.replace(user?.role === 'reader' ? '/portal' : '/dashboard');
    } catch {
      router.replace('/login');
    }
  }, [router]);

  return null;
}
