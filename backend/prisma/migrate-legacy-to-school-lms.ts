import {
  BookCopyCondition,
  BookCopyStatus,
  BorrowItemStatus,
  BorrowRequestStatus,
  BorrowTransactionStatus,
  EducationLevel,
  NotificationType,
  PolicyTargetGroup,
  PrismaClient,
  ReaderCardStatus,
  UserStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';

/**
 * Idempotent Legacy Data Migration Script (10 legacy tables -> 22 School LMS tables).
 * Prerequisites: run `backend/prisma/neon_school_lms_migration.sql` so `_legacy_*` tables exist.
 */

interface LegacyUserRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: string;
  created_at: Date;
}

interface LegacySupplierRow {
  id: string;
  name: string;
}

interface LegacyBookRow {
  code: string;
  cover: string | null;
  title: string;
  author: string;
  category: string;
  isbn: string | null;
  publish_year: number | null;
  description: string | null;
  status: string;
  supplier_id: string | null;
  created_at: Date;
}

interface LegacyReaderRow {
  id: string;
  name: string;
  card: string;
  phone: string;
  email: string;
  type: string;
  status: string;
  created_at: Date;
}

interface LegacyLoanRow {
  id: string;
  reader_id: string;
  created_by_id: number | null;
  loan_date: Date;
  due_date: Date;
  return_date: Date | null;
  renew_count: number;
  status: string;
  notes: string | null;
}

interface LegacyLoanItemRow {
  id: number;
  loan_id: string;
  book_code: string;
  returned_at: Date | null;
}

interface LegacyFineRow {
  id: string;
  loan_id: string | null;
  reader_id: string;
  amount: number;
  reason: string;
  status: string;
}

interface LegacyReservationRow {
  id: string;
  book_code: string;
  reader_id: string | null;
  reader_name: string;
  email: string;
  notes: string | null;
  status: string;
  reserved_at: Date;
}

interface LegacyNotificationRow {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: Date;
}

interface LegacyAuditRow {
  id: string;
  action: string;
  details: string;
  actor_email: string | null;
  user_id: number | null;
  created_at: Date;
}

function slugifyCode(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase()
    .slice(0, 36);
}

function mapLegacyBookStatus(status: string): {
  status: BookCopyStatus;
  condition: BookCopyCondition;
} {
  if (status === 'BORROWED') {
    return { status: BookCopyStatus.BORROWED, condition: BookCopyCondition.GOOD };
  }
  if (status === 'MAINTENANCE') {
    return { status: BookCopyStatus.DAMAGED, condition: BookCopyCondition.WORN };
  }
  return { status: BookCopyStatus.AVAILABLE, condition: BookCopyCondition.GOOD };
}

async function main() {
  const prisma = new PrismaClient();
  const hasLegacy = await prisma.$queryRawUnsafe<{ exists: boolean }[]>(
    `SELECT EXISTS (
       SELECT 1 FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = '_legacy_books'
     ) AS exists`,
  );

  if (!hasLegacy[0]?.exists) {
    console.log('No _legacy_books table found. Skipping legacy backfill.');
    await prisma.$disconnect();
    return;
  }

  console.log('Starting idempotent backfill from _legacy_* tables...');

  // Ensure baseline roles & policies exist first
  const roleCodes = ['ADMIN', 'LIBRARIAN', 'TEACHER', 'STUDENT'] as const;
  const roleMap = new Map<string, string>();
  for (const code of roleCodes) {
    const role = await prisma.role.upsert({
      where: { code },
      update: {},
      create: {
        code,
        name: code,
        isSystem: true,
      },
    });
    roleMap.set(code, role.id);
  }

  const policies = new Map<PolicyTargetGroup, string>();
  const defaultPolicies = [
    {
      targetGroup: PolicyTargetGroup.PRIMARY_STUDENT,
      maxConcurrentBooks: 2,
      defaultLoanDays: 7,
      maxRenewals: 1,
      renewalDays: 7,
      reservationHoldDays: 2,
      allowOverdueRenewal: false,
      damageCompensationRate: 1.0,
    },
    {
      targetGroup: PolicyTargetGroup.SECONDARY_STUDENT,
      maxConcurrentBooks: 4,
      defaultLoanDays: 14,
      maxRenewals: 2,
      renewalDays: 7,
      reservationHoldDays: 3,
      allowOverdueRenewal: false,
      damageCompensationRate: 1.0,
    },
    {
      targetGroup: PolicyTargetGroup.TEACHER,
      maxConcurrentBooks: 8,
      defaultLoanDays: 30,
      maxRenewals: 2,
      renewalDays: 14,
      reservationHoldDays: 5,
      allowOverdueRenewal: false,
      damageCompensationRate: 1.0,
    },
  ];
  for (const p of defaultPolicies) {
    const row = await prisma.libraryPolicy.upsert({
      where: { targetGroup: p.targetGroup },
      update: {},
      create: p,
    });
    policies.set(p.targetGroup, row.id);
  }

  // Academic fallback container for migrated students
  const year = await prisma.academicYear.upsert({
    where: { code: '2025-2026' },
    update: {},
    create: {
      code: '2025-2026',
      name: 'Năm học 2025 - 2026',
      startDate: new Date('2025-09-01'),
      endDate: new Date('2026-06-30'),
      isActive: true,
    },
  });

  const fallbackClass = await prisma.schoolClass.upsert({
    where: {
      academicYearId_name: {
        academicYearId: year.id,
        name: '6A-Chuyển đổi',
      },
    },
    update: {},
    create: {
      academicYearId: year.id,
      name: '6A-Chuyển đổi',
      gradeLevel: 6,
      educationLevel: EducationLevel.SECONDARY,
    },
  });

  // 1. Migrate legacy staff users
  const legacyUsers = await prisma.$queryRawUnsafe<LegacyUserRow[]>(
    'SELECT id, name, email, password_hash, role, created_at FROM "_legacy_users"',
  );
  const legacyUserIdToUuid = new Map<number, string>();
  let fallbackLibrarianUserId: string | undefined;

  for (const u of legacyUsers) {
    const usernameBase = u.email.split('@')[0].slice(0, 40) || `user_${u.id}`;
    const user = await prisma.user.upsert({
      where: { email: u.email.toLowerCase() },
      update: {},
      create: {
        username: `${usernameBase}_${u.id}`,
        email: u.email.toLowerCase(),
        passwordHash: u.password_hash,
        fullName: u.name,
        status: UserStatus.ACTIVE,
        createdAt: u.created_at,
      },
    });
    legacyUserIdToUuid.set(u.id, user.id);

    const roleCode = u.role === 'ADMIN' ? 'ADMIN' : 'LIBRARIAN';
    const roleId = roleMap.get(roleCode);
    if (roleId) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId } },
        update: {},
        create: { userId: user.id, roleId },
      });
    }
    if (roleCode === 'LIBRARIAN' && !fallbackLibrarianUserId) {
      fallbackLibrarianUserId = user.id;
    }
  }

  if (!fallbackLibrarianUserId) {
    fallbackLibrarianUserId = legacyUserIdToUuid.values().next().value;
  }

  // 2. Migrate legacy readers -> users + students/teachers
  const legacyReaders = await prisma.$queryRawUnsafe<LegacyReaderRow[]>(
    'SELECT id, name, card, phone, email, type, status, created_at FROM "_legacy_readers"',
  );
  const defaultTempHash = await bcrypt.hash('ThuVien@123', 10);
  const readerIdToUserUuid = new Map<string, { userId: string; group: PolicyTargetGroup }>();

  for (const rd of legacyReaders) {
    const isTeacher = rd.type === 'LECTURER';
    const status =
      rd.type === 'PUBLIC' || rd.status === 'LOCKED'
        ? UserStatus.LOCKED
        : UserStatus.ACTIVE;
    const cardStatus =
      rd.status === 'ACTIVE' ? ReaderCardStatus.ACTIVE : ReaderCardStatus.LOCKED;
    const email = rd.email.toLowerCase();
    const roleCode = isTeacher ? 'TEACHER' : 'STUDENT';
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        username: `mig_${slugifyCode(rd.id).toLowerCase()}`,
        email,
        passwordHash: defaultTempHash,
        fullName: rd.name,
        status,
        createdAt: rd.created_at,
      },
    });
    const roleId = roleMap.get(roleCode);
    if (roleId) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: user.id, roleId } },
        update: {},
        create: { userId: user.id, roleId },
      });
    }

    if (isTeacher) {
      await prisma.teacher.upsert({
        where: { teacherCode: rd.id },
        update: {},
        create: {
          userId: user.id,
          teacherCode: rd.id,
          libraryCardNumber: rd.card,
          phone: rd.phone,
          cardStatus,
        },
      });
      readerIdToUserUuid.set(rd.id, { userId: user.id, group: PolicyTargetGroup.TEACHER });
    } else {
      await prisma.student.upsert({
        where: { studentCode: rd.id },
        update: {},
        create: {
          userId: user.id,
          schoolClassId: fallbackClass.id,
          studentCode: rd.id,
          libraryCardNumber: rd.card,
          cardStatus,
          guardianPhone: rd.phone,
        },
      });
      readerIdToUserUuid.set(rd.id, {
        userId: user.id,
        group: PolicyTargetGroup.SECONDARY_STUDENT,
      });
    }
  }

  // 3. Fold suppliers + normalize books -> categories, authors, books, book_copies
  const legacySuppliers = await prisma.$queryRawUnsafe<LegacySupplierRow[]>(
    'SELECT id, name FROM "_legacy_suppliers"',
  );
  const supplierNameMap = new Map<string, string>(legacySuppliers.map((s) => [s.id, s.name]));

  const legacyBooks = await prisma.$queryRawUnsafe<LegacyBookRow[]>(
    'SELECT code, cover, title, author, category, isbn, publish_year, description, status, supplier_id, created_at FROM "_legacy_books"',
  );

  const bookCodeToCopyId = new Map<string, { copyId: string; bookId: string }>();

  for (const b of legacyBooks) {
    const catCode = slugifyCode(b.category) || 'GENERAL';
    const category = await prisma.category.upsert({
      where: { code: catCode },
      update: {},
      create: { code: catCode, name: b.category.trim() || 'Tổng hợp' },
    });

    const normalizedIsbn = b.isbn?.trim() || null;
    let book = normalizedIsbn
      ? await prisma.book.findUnique({ where: { isbn: normalizedIsbn } })
      : await prisma.book.findFirst({ where: { title: b.title.trim(), categoryId: category.id } });

    if (!book) {
      book = await prisma.book.create({
        data: {
          isbn: normalizedIsbn,
          title: b.title.trim(),
          categoryId: category.id,
          publishYear: b.publish_year ?? undefined,
          coverUrl: b.cover ?? undefined,
          description: b.description ?? undefined,
          recommendedGradeMin: 6,
          recommendedGradeMax: 9,
          createdAt: b.created_at,
        },
      });

      const authorNames = b.author
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);
      for (let i = 0; i < authorNames.length; i++) {
        let author = await prisma.author.findFirst({ where: { name: authorNames[i] } });
        if (!author) {
          author = await prisma.author.create({ data: { name: authorNames[i] } });
        }
        await prisma.bookAuthor.upsert({
          where: { bookId_authorId: { bookId: book.id, authorId: author.id } },
          update: {},
          create: { bookId: book.id, authorId: author.id, authorOrder: i + 1 },
        });
      }
    }

    const mappedStatus = mapLegacyBookStatus(b.status);
    const copy = await prisma.bookCopy.upsert({
      where: { copyCode: b.code },
      update: {},
      create: {
        bookId: book.id,
        copyCode: b.code,
        status: mappedStatus.status,
        condition: mappedStatus.condition,
        acquiredAt: b.created_at,
        acquisitionSource: b.supplier_id ? supplierNameMap.get(b.supplier_id) : undefined,
      },
    });
    bookCodeToCopyId.set(b.code, { copyId: copy.id, bookId: book.id });
  }

  // 4. Migrate reservations -> borrow_requests & items
  const legacyReservations = await prisma.$queryRawUnsafe<LegacyReservationRow[]>(
    'SELECT id, book_code, reader_id, reader_name, email, notes, status, reserved_at FROM "_legacy_reservations"',
  );
  const resMap = new Map<string, string>();
  for (const r of legacyReservations) {
    const readerMatch = r.reader_id ? readerIdToUserUuid.get(r.reader_id) : undefined;
    const copyInfo = bookCodeToCopyId.get(r.book_code);
    if (!readerMatch || !copyInfo) continue;

    const mappedStatus =
      r.status === 'NOTIFIED' || r.status === 'FULFILLED'
        ? BorrowRequestStatus.APPROVED
        : r.status === 'CANCELLED'
          ? BorrowRequestStatus.CANCELLED
          : BorrowRequestStatus.PENDING;

    const reqRow = await prisma.borrowRequest.upsert({
      where: { requestCode: r.id },
      update: {},
      create: {
        requestCode: r.id,
        requesterUserId: readerMatch.userId,
        status: mappedStatus,
        requestedAt: r.reserved_at,
        notes: r.notes ?? undefined,
      },
    });
    resMap.set(r.id, reqRow.id);

    await prisma.borrowRequestItem.upsert({
      where: {
        borrowRequestId_bookId: {
          borrowRequestId: reqRow.id,
          bookId: copyInfo.bookId,
        },
      },
      update: {},
      create: {
        borrowRequestId: reqRow.id,
        bookId: copyInfo.bookId,
        quantity: 1,
        assignedCopyId:
          mappedStatus === BorrowRequestStatus.APPROVED ? copyInfo.copyId : undefined,
      },
    });
  }

  // 5. Migrate loans, loan_items & fines -> borrow_transactions & borrow_items
  const legacyLoans = await prisma.$queryRawUnsafe<LegacyLoanRow[]>(
    'SELECT id, reader_id, created_by_id, loan_date, due_date, return_date, renew_count, status, notes FROM "_legacy_loans"',
  );
  const legacyItems = await prisma.$queryRawUnsafe<LegacyLoanItemRow[]>(
    'SELECT id, loan_id, book_code, returned_at FROM "_legacy_loan_items"',
  );
  const legacyFines = await prisma.$queryRawUnsafe<LegacyFineRow[]>(
    'SELECT id, loan_id, reader_id, amount, reason, status FROM "_legacy_fines"',
  );

  for (const loan of legacyLoans) {
    const readerMatch = readerIdToUserUuid.get(loan.reader_id);
    if (!readerMatch || !fallbackLibrarianUserId) continue;
    const librarianId =
      (loan.created_by_id ? legacyUserIdToUuid.get(loan.created_by_id) : undefined) ??
      fallbackLibrarianUserId;
    const policyId = policies.get(readerMatch.group)!;

    const txStatus =
      loan.status === 'RETURNED'
        ? BorrowTransactionStatus.RETURNED
        : loan.status === 'OVERDUE'
          ? BorrowTransactionStatus.OVERDUE
          : BorrowTransactionStatus.BORROWED;

    const txRow = await prisma.borrowTransaction.upsert({
      where: { transactionCode: loan.id },
      update: {},
      create: {
        transactionCode: loan.id,
        borrowerUserId: readerMatch.userId,
        librarianUserId: librarianId,
        policyId,
        borrowDate: loan.loan_date,
        dueDate: loan.due_date,
        returnDate: loan.return_date ?? undefined,
        renewCount: loan.renew_count,
        status: txStatus,
        notes: loan.notes ?? undefined,
      },
    });

    const loanFines = legacyFines.filter((f) => f.loan_id === loan.id);
    const fineNote = loanFines.length
      ? loanFines.map((f) => `[Dữ liệu cũ] ${f.reason} (${f.status})`).join('; ')
      : undefined;

    for (const item of legacyItems.filter((li) => li.loan_id === loan.id)) {
      const copyInfo = bookCodeToCopyId.get(item.book_code);
      if (!copyInfo) continue;

      const itemStatus = item.returned_at
        ? BorrowItemStatus.RETURNED
        : txStatus === BorrowTransactionStatus.OVERDUE
          ? BorrowItemStatus.OVERDUE
          : BorrowItemStatus.BORROWED;

      await prisma.borrowItem.upsert({
        where: {
          borrowTransactionId_bookCopyId: {
            borrowTransactionId: txRow.id,
            bookCopyId: copyInfo.copyId,
          },
        },
        update: {},
        create: {
          borrowTransactionId: txRow.id,
          bookCopyId: copyInfo.copyId,
          status: itemStatus,
          returnedAt: item.returned_at ?? undefined,
          returnCondition: item.returned_at ? BookCopyCondition.GOOD : undefined,
          violationNote: fineNote,
        },
      });
    }
  }

  // 6. Migrate notifications & audit logs
  const legacyNotifs = await prisma.$queryRawUnsafe<LegacyNotificationRow[]>(
    'SELECT id, title, message, type, is_read, created_at FROM "_legacy_notifications"',
  );
  if (fallbackLibrarianUserId) {
    for (const n of legacyNotifs) {
      const exists = await prisma.notification.findFirst({
        where: { title: n.title, createdAt: n.created_at },
      });
      if (!exists) {
        await prisma.notification.create({
          data: {
            userId: fallbackLibrarianUserId,
            type: (NotificationType[n.type as keyof typeof NotificationType] ??
              NotificationType.INFO) as NotificationType,
            eventType: 'LEGACY_MIGRATION',
            title: n.title,
            message: n.message,
            isRead: n.is_read,
            createdAt: n.created_at,
          },
        });
      }
    }
  }

  const legacyAudits = await prisma.$queryRawUnsafe<LegacyAuditRow[]>(
    'SELECT id, action, details, actor_email, user_id, created_at FROM "_legacy_audit_logs"',
  );
  for (const a of legacyAudits) {
    const exists = await prisma.auditLog.findFirst({
      where: { action: a.action, createdAt: a.created_at },
    });
    if (!exists) {
      await prisma.auditLog.create({
        data: {
          actorUserId: a.user_id ? legacyUserIdToUuid.get(a.user_id) : undefined,
          actorEmail: a.actor_email ?? undefined,
          action: a.action,
          entityType: 'LEGACY_MIGRATION',
          newValues: { legacyId: a.id, legacyDetails: a.details },
          createdAt: a.created_at,
        },
      });
    }
  }

  const [copyCount, activeBorrowCount] = await Promise.all([
    prisma.bookCopy.count(),
    prisma.borrowItem.count({
      where: { status: { in: [BorrowItemStatus.BORROWED, BorrowItemStatus.OVERDUE] } },
    }),
  ]);
  console.log(
    `Backfill completed cleanly. Legacy books=${legacyBooks.length}, Migrated BookCopy=${copyCount}, Active BorrowItem=${activeBorrowCount}`,
  );
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error('Legacy migration backfill failed:', err);
  process.exit(1);
});
