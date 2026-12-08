export interface AuthUser {
  id: number;
  email: string;
  name: string;
  role: string;
  accessToken?: string;
}

export interface Book {
  code: string;
  cover?: string | null;
  title: string;
  author: string;
  category: string;
  isbn?: string | null;
  publishYear?: number | null;
  description?: string | null;
  status: string;
  statusEnum?: string;
  supplierId?: string | null;
  supplierName?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Reader {
  id: string;
  name: string;
  card: string;
  phone: string;
  email: string;
  type: string;
  typeEnum?: string;
  status: string;
  statusEnum?: string;
  loans?: Array<{
    id: string;
    date: string;
    due: string;
    returnDate?: string | null;
    status: string;
    books: string[];
    bookTitles?: string[];
  }>;
  fines?: Array<{
    id: string;
    loanId?: string | null;
    amount: number;
    reason: string;
    status: string;
    date: string;
  }>;
}

export interface LoanBookDetail {
  code: string;
  title: string;
  author: string;
  cover?: string | null;
}

export interface Loan {
  id: string;
  readerId: string;
  readerName: string;
  readerType?: string;
  date: string;
  due: string;
  returnDate?: string | null;
  renewCount: number;
  status: string;
  statusEnum?: string;
  overdueDays: number;
  notes?: string | null;
  books: string[];
  bookDetails?: LoanBookDetail[];
  fines?: Fine[];
  generatedFine?: Fine | null;
}

export interface Fine {
  id: string;
  loanId?: string | null;
  readerId: string;
  readerName: string;
  amount: number;
  reason: string;
  status: string;
  statusEnum?: string;
  date: string;
  paidAt?: string | null;
}

export interface FineCalculationResult {
  amount: number;
  billableDays: number;
  dailyRate: number;
  damageFee: number;
  strategyName: string;
  reason: string;
  overdueDays?: number;
  bookCount?: number;
  loanId?: string;
  readerName?: string;
}

export interface Reservation {
  id: string;
  bookCode: string;
  bookTitle?: string;
  readerId?: string | null;
  readerName: string;
  email: string;
  phone?: string | null;
  notifyMethod?: string;
  notes?: string | null;
  status: string;
  date: string;
}

export interface Supplier {
  id: string;
  name: string;
  contact: string;
  phone: string;
  email: string;
  books: number;
  linkedBookCount?: number;
  status: string;
  suppliedBooks?: Array<{
    code: string;
    title: string;
    author: string;
    category: string;
    status: string;
  }>;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  isRead: boolean;
  date: string;
}

export interface AuditLogItem {
  id: string;
  action: string;
  details: string;
  user: string;
  email?: string;
  date: string;
}

export interface ReportSummary {
  books: number;
  readers: number;
  loans: number;
  activeLoans: number;
  overdueLoans: number;
  fines: number;
  unpaidFines: number;
  bookStatus: {
    available: number;
    borrowed: number;
    maintenance: number;
  };
  categories: Array<{ name: string; count: number }>;
}

export interface MonthlyLoansReport {
  months: string[];
  values: number[];
}
