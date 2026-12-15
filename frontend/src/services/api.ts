import axios from 'axios';
import type {
  AuditLogItem,
  AuthUser,
  Book,
  Fine,
  FineCalculationResult,
  Loan,
  MonthlyLoansReport,
  NotificationItem,
  Reader,
  ReportSummary,
  Reservation,
  StaffUser,
  Supplier,
} from '@/types/lms';

function resolveApiBaseUrl(): string {
  const raw = (
    process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000/api'
  )
    .trim()
    .replace(/\/+$/, '');
  return raw.endsWith('/api') ? raw : `${raw}/api`;
}

const API_BASE_URL = resolveApiBaseUrl();

const client = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    Accept: 'application/json',
  },
});

client.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('lms_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      typeof window !== 'undefined' &&
      error?.response?.status === 401 &&
      !window.location.pathname.startsWith('/login')
    ) {
      localStorage.removeItem('lms_token');
      localStorage.removeItem('lms_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);

const unwrap = <T>(promise: Promise<{ data: T }>): Promise<T> =>
  promise.then((res) => res.data);

export function getErrorMessage(error: unknown, fallback = 'Đã xảy ra lỗi'): string {
  if (axios.isAxiosError(error)) {
    const msg = error.response?.data?.message;
    if (Array.isArray(msg)) return msg.join(', ');
    if (typeof msg === 'string') return msg;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export const api = {
  // Auth
  login: async (email: string, password: string): Promise<AuthUser> => {
    const data = await unwrap<AuthUser>(client.post('/auth/login', { email, password }));
    if (typeof window !== 'undefined' && data.accessToken) {
      localStorage.setItem('lms_token', data.accessToken);
      localStorage.setItem('lms_user', JSON.stringify(data));
    }
    return data;
  },
  registerStudent: async (payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    studentCode?: string;
    faculty?: string;
  }): Promise<AuthUser> => {
    const data = await unwrap<AuthUser>(client.post('/auth/register', payload));
    if (typeof window !== 'undefined' && data.accessToken) {
      localStorage.setItem('lms_token', data.accessToken);
      localStorage.setItem('lms_user', JSON.stringify(data));
    }
    return data;
  },
  readerLogin: async (email: string, card: string): Promise<AuthUser> => {
    const data = await unwrap<AuthUser>(
      client.post('/auth/reader-login', { email, card }),
    );
    if (typeof window !== 'undefined' && data.accessToken) {
      localStorage.setItem('lms_token', data.accessToken);
      localStorage.setItem('lms_user', JSON.stringify(data));
    }
    return data;
  },
  forgotPassword: (email: string) =>
    unwrap<{ message: string; challengeToken?: string; demoOtp?: string }>(
      client.post('/auth/forgot-password', { email }),
    ),
  resetPassword: (
    email: string,
    otp: string,
    newPass: string,
    challengeToken?: string,
  ) =>
    unwrap<{ message: string }>(
      client.post('/auth/reset-password', { email, otp, newPass, challengeToken }),
    ),
  me: () => unwrap<AuthUser>(client.get('/auth/me')),
  logout: async () => {
    try {
      await client.post('/auth/logout');
    } finally {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('lms_token');
        localStorage.removeItem('lms_user');
      }
    }
  },
  changePassword: (current: string, newPass: string) =>
    unwrap<{ message: string }>(client.post('/auth/change-password', { current, newPass })),
  updateProfile: async (payload: { name: string; role?: string }): Promise<AuthUser> => {
    const data = await unwrap<AuthUser>(client.put('/auth/profile', payload));
    if (typeof window !== 'undefined') {
      const existing = JSON.parse(localStorage.getItem('lms_user') || '{}');
      localStorage.setItem('lms_user', JSON.stringify({ ...existing, ...data }));
    }
    return data;
  },

  // Books
  getBooks: (params?: { q?: string; category?: string; status?: string }) =>
    unwrap<Book[]>(client.get('/books', { params })),
  getBookByCode: (code: string) =>
    unwrap<Book>(client.get(`/books/${encodeURIComponent(code)}`)),
  getRelatedBooks: (code: string) =>
    unwrap<Book[]>(client.get(`/books/${encodeURIComponent(code)}/related`)),
  createBook: (payload: FormData | Record<string, unknown>) =>
    unwrap<Book>(client.post('/books', payload)),
  updateBook: (code: string, payload: FormData | Record<string, unknown>) =>
    unwrap<Book>(client.put(`/books/${encodeURIComponent(code)}`, payload)),
  deleteBook: (code: string) =>
    unwrap<{ message: string }>(client.delete(`/books/${encodeURIComponent(code)}`)),

  // Readers
  getReaders: () => unwrap<Reader[]>(client.get('/readers')),
  getReaderById: (id: string) =>
    unwrap<Reader>(client.get(`/readers/${encodeURIComponent(id)}`)),
  createReader: (payload: Record<string, unknown>) =>
    unwrap<Reader>(client.post('/readers', payload)),
  updateReader: (id: string, payload: Record<string, unknown>) =>
    unwrap<Reader>(client.put(`/readers/${encodeURIComponent(id)}`, payload)),
  deleteReader: (id: string) =>
    unwrap<{ message: string }>(client.delete(`/readers/${encodeURIComponent(id)}`)),

  // Loans
  getLoans: () => unwrap<Loan[]>(client.get('/loans')),
  getLoanById: (id: string) =>
    unwrap<Loan>(client.get(`/loans/${encodeURIComponent(id)}`)),
  previewLoanFine: (id: string, damagedBooks = 0) =>
    unwrap<FineCalculationResult>(
      client.get(`/loans/${encodeURIComponent(id)}/fine-preview`, {
        params: { damagedBooks },
      }),
    ),
  createLoan: (payload: Record<string, unknown>) =>
    unwrap<Loan>(client.post('/loans', payload)),
  updateLoan: (id: string, payload: Record<string, unknown>) =>
    unwrap<Loan>(client.put(`/loans/${encodeURIComponent(id)}`, payload)),
  returnLoanItems: (
    id: string,
    payload: { bookCodes: string[]; damagedBooks?: number; autoCreateFine?: boolean },
  ) =>
    unwrap<Loan & { returnedBookCodes: string[]; allReturned: boolean }>(
      client.post(`/loans/${encodeURIComponent(id)}/return-items`, payload),
    ),
  cancelLoan: (id: string) =>
    unwrap<{ message: string }>(client.delete(`/loans/${encodeURIComponent(id)}`)),

  // Fines
  getFines: () => unwrap<Fine[]>(client.get('/fines')),
  calculateFine: (payload: {
    readerType: string;
    overdueDays: number;
    bookCount: number;
    damagedBooks?: number;
  }) => unwrap<FineCalculationResult>(client.post('/fines/calculate', payload)),
  createFine: (payload: Record<string, unknown>) =>
    unwrap<Fine>(client.post('/fines', payload)),
  markFinePaid: (id: string) =>
    unwrap<Fine>(client.patch(`/fines/${encodeURIComponent(id)}/paid`)),
  deleteFine: (id: string) =>
    unwrap<{ message: string }>(client.delete(`/fines/${encodeURIComponent(id)}`)),

  // Reservations
  getReservations: () => unwrap<Reservation[]>(client.get('/reservations')),
  createReservation: (payload: Record<string, unknown>) =>
    unwrap<{ message: string; reservation: Reservation; email_sent: boolean }>(
      client.post('/reservations', payload),
    ),
  updateReservationStatus: (id: string, status: string) =>
    unwrap<Reservation>(
      client.patch(`/reservations/${encodeURIComponent(id)}/status`, { status }),
    ),
  fulfillReservation: (id: string) =>
    unwrap<{ message: string; loanId: string; reservation: Reservation }>(
      client.post(`/reservations/${encodeURIComponent(id)}/fulfill`),
    ),
  deleteReservation: (id: string) =>
    unwrap<{ message: string }>(
      client.delete(`/reservations/${encodeURIComponent(id)}`),
    ),

  // Users (Admin RBAC)
  getUsers: (params?: { role?: string; q?: string }) =>
    unwrap<StaffUser[]>(client.get('/users', { params })),
  createUser: (payload: Record<string, unknown>) =>
    unwrap<StaffUser>(client.post('/users', payload)),
  updateUser: (id: number, payload: Record<string, unknown>) =>
    unwrap<StaffUser>(client.put(`/users/${id}`, payload)),
  toggleUserStatus: (id: number) =>
    unwrap<StaffUser>(client.patch(`/users/${id}/toggle-status`)),
  deleteUser: (id: number) =>
    unwrap<{ message: string }>(client.delete(`/users/${id}`)),

  // Suppliers
  getSuppliers: () => unwrap<Supplier[]>(client.get('/suppliers')),
  getSupplierById: (id: string) =>
    unwrap<Supplier>(client.get(`/suppliers/${encodeURIComponent(id)}`)),
  createSupplier: (payload: Record<string, unknown>) =>
    unwrap<Supplier>(client.post('/suppliers', payload)),
  updateSupplier: (id: string, payload: Record<string, unknown>) =>
    unwrap<Supplier>(client.put(`/suppliers/${encodeURIComponent(id)}`, payload)),
  deleteSupplier: (id: string) =>
    unwrap<{ message: string }>(client.delete(`/suppliers/${encodeURIComponent(id)}`)),

  // Notifications
  getNotifications: () => unwrap<NotificationItem[]>(client.get('/notifications')),
  createNotification: (payload: { title: string; message: string; type?: string }) =>
    unwrap<NotificationItem>(client.post('/notifications', payload)),
  markNotificationRead: (id: string) =>
    unwrap<NotificationItem>(
      client.patch(`/notifications/${encodeURIComponent(id)}/read`),
    ),
  markAllNotificationsRead: () =>
    unwrap<{ message: string }>(client.patch('/notifications/read-all')),
  sendDueReminders: () =>
    unwrap<{ remindedCount: number; message: string }>(
      client.post('/notifications/send-due-reminders'),
    ),
  deleteNotification: (id: string) =>
    unwrap<{ message: string }>(
      client.delete(`/notifications/${encodeURIComponent(id)}`),
    ),

  // Audit logs
  getAuditLogs: () => unwrap<AuditLogItem[]>(client.get('/audit-logs')),

  // Reports
  getReportSummary: (params?: { from?: string; to?: string; category?: string }) =>
    unwrap<ReportSummary>(client.get('/reports/summary', { params })),
  getMonthlyLoans: () => unwrap<MonthlyLoansReport>(client.get('/reports/monthly-loans')),

  // Reader Self-Service Portal
  getPortalMe: () => unwrap<any>(client.get('/portal/me')),
  getPortalRecommendations: () => unwrap<any[]>(client.get('/portal/recommendations')),
  portalRenewLoan: (loanId: string, extraDays?: number) =>
    unwrap<{ message: string; due: string; renewCount: number }>(
      client.post(`/portal/loans/${encodeURIComponent(loanId)}/renew`, {
        extraDays,
      }),
    ),
  portalReserveBook: (bookCode: string, notes?: string) =>
    unwrap<{ message: string; id: string }>(
      client.post('/portal/reservations', { bookCode, notes }),
    ),
  portalCancelReservation: (id: string) =>
    unwrap<{ message: string }>(
      client.delete(`/portal/reservations/${encodeURIComponent(id)}`),
    ),

  // System Backup & Restore (Admin/IT)
  getSystemStats: () => unwrap<any>(client.get('/system/stats')),
  downloadSystemBackup: () => unwrap<any>(client.get('/system/backup')),
  restoreSystemBackup: (payload: unknown) =>
    unwrap<{ message: string; restoredCounts: Record<string, number> }>(
      client.post('/system/restore', payload),
    ),
};
