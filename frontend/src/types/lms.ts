export type UserRoleCode = 'ADMIN' | 'LIBRARIAN' | 'TEACHER' | 'STUDENT';
export type AccountStatus = 'ACTIVE' | 'LOCKED' | 'INACTIVE';
export type EducationLevel = 'PRIMARY' | 'SECONDARY';
export type ReaderCardStatus = 'ACTIVE' | 'LOCKED' | 'EXPIRED';
export type BookCopyCondition = 'GOOD' | 'WORN' | 'DAMAGED' | 'LOST';
export type BookCopyStatus =
  | 'AVAILABLE'
  | 'RESERVED'
  | 'BORROWED'
  | 'DAMAGED'
  | 'LOST';
export type BorrowRequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED';
export type BorrowTransactionStatus =
  | 'BORROWED'
  | 'OVERDUE'
  | 'RETURNED'
  | 'LOST';
export type RenewalRequestStatus =
  | 'NONE'
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED';
export type BorrowItemStatus =
  | 'BORROWED'
  | 'OVERDUE'
  | 'RETURNED'
  | 'DAMAGED'
  | 'LOST';
export type PolicyTargetGroup =
  | 'PRIMARY_STUDENT'
  | 'SECONDARY_STUDENT'
  | 'TEACHER';
export type NotificationType = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  status: AccountStatus;
  roles: string[];
  permissions: string[];
  userKind: 'STAFF' | 'TEACHER' | 'STUDENT';
  studentCode?: string | null;
  teacherCode?: string | null;
  cardNumber?: string | null;
  cardStatus?: ReaderCardStatus | null;
  className?: string | null;
  gradeLevel?: number | null;
  educationLevel?: EducationLevel | null;
  academicYearName?: string | null;
  department?: string | null;
}

export interface LoginResponse {
  accessToken: string;
  user: AuthUser;
}

export interface UserRecord {
  id: string;
  username: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  status: AccountStatus;
  lastLoginAt?: string | null;
  createdAt: string;
  roles: string[];
  roleNames: string[];
  studentCode?: string | null;
  teacherCode?: string | null;
}

export interface RoleRecord {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  isSystem: boolean;
  userCount: number;
  permissions: string[];
}

export interface PermissionRecord {
  id: string;
  code: string;
  module: string;
  description?: string | null;
}

export interface AcademicYearRecord {
  id: string;
  code: string;
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  _count?: { classes: number };
}

export interface SchoolClassRecord {
  id: string;
  academicYearId: string;
  name: string;
  gradeLevel: number;
  educationLevel: EducationLevel;
  academicYear: AcademicYearRecord;
  homeroomTeacher?: { user: { fullName: string } } | null;
  _count?: { students: number };
}

export interface StudentRecord {
  id: string;
  userId: string;
  schoolClassId: string;
  studentCode: string;
  libraryCardNumber: string;
  cardStatus: ReaderCardStatus;
  dateOfBirth?: string | null;
  gender?: string | null;
  guardianName?: string | null;
  guardianPhone?: string | null;
  user: {
    id: string;
    username: string;
    email: string;
    fullName: string;
    status: AccountStatus;
  };
  schoolClass: SchoolClassRecord;
}

export interface TeacherRecord {
  id: string;
  userId: string;
  teacherCode: string;
  libraryCardNumber: string;
  department?: string | null;
  phone?: string | null;
  cardStatus: ReaderCardStatus;
  user: {
    id: string;
    username: string;
    email: string;
    fullName: string;
    status: AccountStatus;
  };
  homeroomClasses?: Array<{ id: string; name: string }>;
}

export interface LibraryPolicyRecord {
  id: string;
  targetGroup: PolicyTargetGroup;
  targetGroupLabel: string;
  maxConcurrentBooks: number;
  defaultLoanDays: number;
  maxRenewals: number;
  renewalDays: number;
  reservationHoldDays: number;
  allowOverdueRenewal: boolean;
  damageCompensationRate: number;
  isActive: boolean;
  updatedAt: string;
}

export interface CategoryRecord {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  _count?: { books: number };
}

export interface AuthorRecord {
  id: string;
  name: string;
  nationality?: string | null;
  biography?: string | null;
  _count?: { bookAuthors: number };
}

export interface PublisherRecord {
  id: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  _count?: { books: number };
}

export interface CatalogBook {
  id: string;
  isbn?: string | null;
  title: string;
  subtitle?: string | null;
  categoryId: string;
  categoryName: string;
  publisherId?: string | null;
  publisherName?: string | null;
  publishYear?: number | null;
  language: string;
  pageCount?: number | null;
  recommendedGradeMin?: number | null;
  recommendedGradeMax?: number | null;
  coverUrl?: string | null;
  description?: string | null;
  authors: Array<{ id: string; name: string }>;
  totalCopies: number;
  availableCopies: number;
  reservedCopies?: number;
  borrowedCopies?: number;
  copies?: Array<{
    id: string;
    copyCode: string;
    shelfLocation?: string | null;
    status: BookCopyStatus;
  }>;
}

export interface BookCopyRecord {
  id: string;
  bookId: string;
  copyCode: string;
  shelfLocation?: string | null;
  condition: BookCopyCondition;
  conditionLabel: string;
  status: BookCopyStatus;
  statusLabel: string;
  acquiredAt?: string | null;
  acquisitionSource?: string | null;
  unitPrice?: number | null;
  notes?: string | null;
  bookTitle: string;
  categoryName: string;
}

export interface BorrowRequestRecord {
  id: string;
  requestCode: string;
  requesterUserId: string;
  status: BorrowRequestStatus;
  requestedAt: string;
  reviewedAt?: string | null;
  holdExpiresAt?: string | null;
  rejectionReason?: string | null;
  notes?: string | null;
  requester: {
    id: string;
    fullName: string;
    email: string;
    studentProfile?: {
      studentCode: string;
      libraryCardNumber: string;
      schoolClass: { name: string; educationLevel: EducationLevel };
    } | null;
    teacherProfile?: {
      teacherCode: string;
      libraryCardNumber: string;
      department?: string | null;
    } | null;
  };
  items: Array<{
    id: string;
    bookId: string;
    quantity: number;
    assignedCopyId?: string | null;
    book: { id: string; title: string; coverUrl?: string | null };
    assignedCopy?: { id: string; copyCode: string; shelfLocation?: string | null } | null;
  }>;
}

export interface BorrowTransactionRecord {
  id: string;
  transactionCode: string;
  borrowerUserId: string;
  borrowRequestId?: string | null;
  borrowDate: string;
  dueDate: string;
  returnDate?: string | null;
  renewCount: number;
  renewalRequestStatus: RenewalRequestStatus;
  renewalRequestedAt?: string | null;
  renewalReviewNote?: string | null;
  status: BorrowTransactionStatus;
  notes?: string | null;
  borrower: {
    id: string;
    fullName: string;
    email: string;
    studentProfile?: {
      studentCode: string;
      libraryCardNumber: string;
      schoolClass: { name: string; educationLevel: EducationLevel };
    } | null;
    teacherProfile?: {
      teacherCode: string;
      libraryCardNumber: string;
      department?: string | null;
    } | null;
  };
  policy: {
    targetGroup: PolicyTargetGroup;
    maxRenewals: number;
    renewalDays: number;
  };
  items: Array<{
    id: string;
    bookCopyId: string;
    status: BorrowItemStatus;
    returnedAt?: string | null;
    returnCondition?: BookCopyCondition | null;
    violationNote?: string | null;
    compensationAmount?: number | null;
    bookCopy: {
      id: string;
      copyCode: string;
      shelfLocation?: string | null;
      book: { id: string; title: string; coverUrl?: string | null };
    };
  }>;
}

export interface NotificationItem {
  id: string;
  type: NotificationType;
  eventType: string;
  title: string;
  message: string;
  referenceType?: string | null;
  referenceId?: string | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface ReportOverview {
  kpis: {
    totalTitles: number;
    totalCopies: number;
    availableCopies: number;
    reservedCopies: number;
    borrowedCopies: number;
    damagedCopies: number;
    lostCopies: number;
    activeStudents: number;
    activeTeachers: number;
    pendingRequests: number;
    pendingRenewals: number;
    activeBorrowedTransactions: number;
    overdueTransactions: number;
  };
  categories: Array<{ name: string; bookCount: number }>;
  topBooks: Array<{ bookId: string; title: string; category: string; borrowCount: number }>;
  overdueList: Array<{
    id: string;
    transactionCode: string;
    dueDate: string;
    borrowerName: string;
    borrowerClass?: string | null;
    borrowerGroup: string;
    contactPhone?: string | null;
    titles: string[];
  }>;
}

export interface AuditLogItem {
  id: string;
  actorUserId?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  createdAt: string;
  actorUser?: { id: string; fullName: string; email: string } | null;
}
