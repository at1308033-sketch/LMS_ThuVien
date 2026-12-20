'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AuthUser } from '@/types/lms';
import { api } from '@/services/api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<AuthUser | null>>;
  hasRole: (role: string) => boolean;
  hasPermission: (perm: string) => boolean;
  getHomeRoute: (targetUser?: AuthUser | null) => string;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function getHomeRouteForUser(u?: AuthUser | null): string {
  if (!u) return '/login';
  if (u.roles.includes('ADMIN') || u.roles.includes('LIBRARIAN')) {
    return '/dashboard';
  }
  if (u.roles.includes('TEACHER')) {
    return '/portal/teacher';
  }
  return '/portal/student';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const raw = localStorage.getItem('lms_user');
    const token = localStorage.getItem('lms_token');
    if (raw && token) {
      try {
        setUser(JSON.parse(raw));
      } catch {
        localStorage.removeItem('lms_user');
        localStorage.removeItem('lms_token');
      }
    }
    setLoading(false);
  }, []);

  const login = async (identifier: string, password: string) => {
    const loggedIn = await api.login(identifier, password);
    setUser(loggedIn);
    router.push(getHomeRouteForUser(loggedIn));
  };

  const logout = async () => {
    await api.logout();
    setUser(null);
    router.push('/login');
  };

  const hasRole = (role: string) => Boolean(user?.roles.includes(role));
  const hasPermission = (perm: string) => Boolean(user?.permissions.includes(perm));

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        setUser,
        hasRole,
        hasPermission,
        getHomeRoute: (u = user) => getHomeRouteForUser(u),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
