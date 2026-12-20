import axios from 'axios';
import type {
  AcademicYearRecord,
  AuditLogItem,
  AuthUser,
  AuthorRecord,
  BookCopyRecord,
  BorrowRequestRecord,
  BorrowTransactionRecord,
  CatalogBook,
  CategoryRecord,
  LibraryPolicyRecord,
  LoginResponse,
  NotificationItem,
  PermissionRecord,
  PublisherRecord,
  ReportOverview,
  RoleRecord,
  SchoolClassRecord,
  StudentRecord,
  TeacherRecord,
  UserRecord,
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

export function getErrorMessage(
  error: unknown,
  fallback = 'Đã xảy ra lỗi hệ thống',
): string {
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
  login: async (identifier: string, password: string): Promise<AuthUser> => {
    const data = await unwrap<LoginResponse>(
      client.post('/auth/login', { identifier, password }),
    );
    if (typeof window !== 'undefined' && data.accessToken) {
      localStorage.setItem('lms_token', data.accessToken);
      localStorage.setItem('lms_user', JSON.stringify(data.user));
    }
    return data.user;
  },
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
  getProfile: () => unwrap<AuthUser>(client.get('/auth/profile')),
  updateProfile: (payload: { fullName?: string; avatarUrl?: string }) =>
    unwrap<AuthUser>(client.patch('/auth/profile', payload)),
  changePassword: (currentPassword: string, newPassword: string) =>
    unwrap<{ ok: boolean; message: string }>(
      client.put('/auth/change-password', { currentPassword, newPassword }),
    ),
  forgotPassword: (email: string) =>
    unwrap<{ ok: boolean; message: string; devOtpPreview?: string }>(
      client.post('/auth/forgot-password', { email }),
    ),
  resetPassword: (email: string, otp: string, newPassword: string) =>
    unwrap<{ ok: boolean; message: string }>(
      client.post('/auth/reset-password', { email, otp, newPassword }),
    ),

  // Users & RBAC (Admin)
  getUsers: (params?: { q?: string; role?: string; status?: string }) =>
    unwrap<UserRecord[]>(client.get('/users', { params })),
  createUser: (payload: {
    username: string;
    email: string;
    fullName: string;
    password: string;
    roleCodes: string[];
  }) => unwrap<UserRecord>(client.post('/users', payload)),
  updateUser: (
    id: string,
    payload: {
      fullName?: string;
      status?: string;
      roleCodes?: string[];
      resetPassword?: string;
    },
  ) => unwrap<UserRecord>(client.patch(`/users/${id}`, payload)),
  getRbacMatrix: () =>
    unwrap<{ roles: RoleRecord[]; permissions: PermissionRecord[] }>(
      client.get('/users/rbac/matrix'),
    ),
  updateRolePermissions: (roleCode: string, permissionCodes: string[]) =>
    unwrap<{ roles: RoleRecord[]; permissions: PermissionRecord[] }>(
      client.put(`/users/rbac/roles/${roleCode}/permissions`, { permissionCodes }),
    ),

  // Academic (Years, Classes, Students, Teachers)
  getAcademicYears: () => unwrap<AcademicYearRecord[]>(client.get('/academic/years')),
  createAcademicYear: (payload: {
    code: string;
    name: string;
    startDate: string;
    endDate: string;
    isActive?: boolean;
  }) => unwrap<AcademicYearRecord>(client.post('/academic/years', payload)),
  activateAcademicYear: (id: string) =>
    unwrap<AcademicYearRecord>(client.patch(`/academic/years/${id}/activate`)),
  getClasses: (params?: { academicYearId?: string; educationLevel?: string }) =>
    unwrap<SchoolClassRecord[]>(client.get('/academic/classes', { params })),
  createClass: (payload: {
    academicYearId: string;
    name: string;
    gradeLevel: number;
    homeroomTeacherId?: string;
  }) => unwrap<SchoolClassRecord>(client.post('/academic/classes', payload)),
  getStudents: (params?: {
    q?: string;
    schoolClassId?: string;
    educationLevel?: string;
  }) => unwrap<StudentRecord[]>(client.get('/academic/students', { params })),
  createStudent: (payload: Record<string, unknown>) =>
    unwrap<StudentRecord>(client.post('/academic/students', payload)),
  bulkImportStudents: (payload: {
    schoolClassId: string;
    defaultPassword?: string;
    students: Array<Record<string, unknown>>;
  }) =>
    unwrap<{
      schoolClass: string;
      createdCount: number;
      skippedEmails: string[];
    }>(client.post('/academic/students/bulk-import', payload)),
  updateStudent: (id: string, payload: Record<string, unknown>) =>
    unwrap<StudentRecord>(client.patch(`/academic/students/${id}`, payload)),
  getTeachers: (q?: string) =>
    unwrap<TeacherRecord[]>(client.get('/academic/teachers', { params: q ? { q } : undefined })),
  createTeacher: (payload: Record<string, unknown>) =>
    unwrap<TeacherRecord>(client.post('/academic/teachers', payload)),
  updateTeacher: (id: string, payload: Record<string, unknown>) =>
    unwrap<TeacherRecord>(client.patch(`/academic/teachers/${id}`, payload)),

  // Policies
  getPolicies: () => unwrap<LibraryPolicyRecord[]>(client.get('/policies')),
  updatePolicy: (targetGroup: string, payload: Record<string, unknown>) =>
    unwrap<LibraryPolicyRecord>(client.put(`/policies/${targetGroup}`, payload)),

  // Catalog
  searchBooks: (params?: {
    q?: string;
    categoryId?: string;
    authorId?: string;
    gradeLevel?: number;
    availableOnly?: boolean;
    page?: number;
    limit?: number;
  }) =>
    unwrap<{ items: CatalogBook[]; total: number; page: number; limit: number }>(
      client.get('/catalog/books', { params }),
    ),
  getBookDetail: (id: string) =>
    unwrap<CatalogBook>(client.get(`/catalog/books/${id}`)),
  createBook: (payload: Record<string, unknown>) =>
    unwrap<CatalogBook>(client.post('/catalog/books', payload)),
  updateBook: (id: string, payload: Record<string, unknown>) =>
    unwrap<CatalogBook>(client.patch(`/catalog/books/${id}`, payload)),
  archiveBook: (id: string) =>
    unwrap<{ ok: boolean }>(client.delete(`/catalog/books/${id}`)),
  getCategories: () => unwrap<CategoryRecord[]>(client.get('/catalog/categories')),
  createCategory: (payload: { code: string; name: string; description?: string }) =>
    unwrap<CategoryRecord>(client.post('/catalog/categories', payload)),
  getAuthors: () => unwrap<AuthorRecord[]>(client.get('/catalog/authors')),
  createAuthor: (payload: { name: string; nationality?: string }) =>
    unwrap<AuthorRecord>(client.post('/catalog/authors', payload)),
  getPublishers: () => unwrap<PublisherRecord[]>(client.get('/catalog/publishers')),
  createPublisher: (payload: { name: string; address?: string }) =>
    unwrap<PublisherRecord>(client.post('/catalog/publishers', payload)),

  // Inventory (BookCopy)
  getCopies: (params?: {
    bookId?: string;
    status?: string;
    condition?: string;
    q?: string;
  }) => unwrap<BookCopyRecord[]>(client.get('/inventory/copies', { params })),
  addCopies: (payload: Record<string, unknown>) =>
    unwrap<{ addedCount: number; copies: BookCopyRecord[] }>(
      client.post('/inventory/copies', payload),
    ),
  updateCopy: (id: string, payload: Record<string, unknown>) =>
    unwrap<BookCopyRecord>(client.patch(`/inventory/copies/${id}`, payload)),
  restoreDamagedCopy: (id: string) =>
    unwrap<BookCopyRecord>(client.patch(`/inventory/copies/${id}/restore`)),

  // Borrowing & Circulation
  createBorrowRequest: (bookIds: string[], notes?: string) =>
    unwrap<BorrowRequestRecord>(client.post('/borrowing/requests', { bookIds, notes })),
  getMyRequests: () =>
    unwrap<BorrowRequestRecord[]>(client.get('/borrowing/requests/mine')),
  cancelMyRequest: (id: string) =>
    unwrap<BorrowRequestRecord>(client.patch(`/borrowing/requests/${id}/cancel`)),
  getAllRequests: (status?: string) =>
    unwrap<BorrowRequestRecord[]>(
      client.get('/borrowing/requests', { params: status ? { status } : undefined }),
    ),
  reviewRequest: (
    id: string,
    decision: 'APPROVE' | 'REJECT',
    rejectionReason?: string,
  ) =>
    unwrap<BorrowRequestRecord>(
      client.patch(`/borrowing/requests/${id}/review`, {
        decision,
        rejectionReason,
      }),
    ),
  checkout: (payload: {
    borrowRequestId?: string;
    borrowerUserId?: string;
    copyCodes?: string[];
    notes?: string;
  }) =>
    unwrap<BorrowTransactionRecord>(
      client.post('/borrowing/transactions/checkout', payload),
    ),
  getMyTransactions: () =>
    unwrap<BorrowTransactionRecord[]>(
      client.get('/borrowing/transactions/mine'),
    ),
  getAllTransactions: (params?: { status?: string; pendingRenewalOnly?: boolean }) =>
    unwrap<BorrowTransactionRecord[]>(
      client.get('/borrowing/transactions', { params }),
    ),
  returnItems: (
    transactionId: string,
    items: Array<{ copyCode?: string; bookCopyId?: string; condition: string; violationNote?: string }>,
  ) =>
    unwrap<BorrowTransactionRecord>(
      client.post(`/borrowing/transactions/${transactionId}/return`, { items }),
    ),
  requestRenewal: (transactionId: string) =>
    unwrap<BorrowTransactionRecord>(
      client.post(`/borrowing/transactions/${transactionId}/renewal-request`),
    ),
  reviewRenewal: (transactionId: string, approve: boolean, note?: string) =>
    unwrap<BorrowTransactionRecord>(
      client.patch(`/borrowing/transactions/${transactionId}/renewal-review`, {
        approve,
        note,
      }),
    ),
  sweepOverdue: () =>
    unwrap<{ markedOverdue: number }>(
      client.post('/borrowing/transactions/sweep-overdue'),
    ),

  // Notifications, Reports & Audit
  getNotifications: () =>
    unwrap<{ items: NotificationItem[]; unreadCount: number }>(
      client.get('/notifications/mine'),
    ),
  markNotificationRead: (id: string) =>
    unwrap<{ ok: boolean }>(client.patch(`/notifications/${id}/read`)),
  markAllNotificationsRead: () =>
    unwrap<{ ok: boolean }>(client.patch('/notifications/read-all')),
  getReportOverview: () => unwrap<ReportOverview>(client.get('/reports/overview')),
  getAuditLogs: (params?: { action?: string; q?: string; limit?: number }) =>
    unwrap<AuditLogItem[]>(client.get('/audit/logs', { params })),
  getSystemSnapshot: () => unwrap<Record<string, unknown>>(client.get('/audit/snapshot')),
};
