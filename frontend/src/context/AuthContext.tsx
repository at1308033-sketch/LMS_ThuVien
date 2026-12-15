'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AuthUser } from '@/types/lms';
import { api } from '@/services/api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  registerStudent: (payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    studentCode?: string;
    faculty?: string;
  }) => Promise<AuthUser>;
  readerLogin: (email: string, card: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<AuthUser | null>>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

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

  const login = async (email: string, password: string) => {
    const loggedIn = await api.login(email, password);
    setUser(loggedIn);
    router.push(loggedIn.role === 'student' ? '/portal' : '/dashboard');
  };

  const registerStudent = async (payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    studentCode?: string;
    faculty?: string;
  }) => {
    const registered = await api.registerStudent(payload);
    setUser(registered);
    router.push('/portal');
    return registered;
  };

  const readerLogin = async (email: string, card: string) => {
    const loggedIn = await api.readerLogin(email, card);
    setUser(loggedIn);
    router.push('/portal');
  };

  const logout = async () => {
    await api.logout();
    setUser(null);
    router.push('/login');
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, registerStudent, readerLogin, logout, setUser }}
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
