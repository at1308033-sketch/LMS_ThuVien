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
  RenewalRequestStatus,
  UserStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const coverUrl = (filename: string) => `/covers/${filename}`;

const PERMISSIONS_CATALOG: Array<{ code: string; module: string; description: string }> = [
  { code: 'auth:profile', module: 'auth', description: 'Xem/cập nhật hồ sơ và đổi mật khẩu' },
  { code: 'user:manage', module: 'users-rbac', description: 'Quản lý tài khoản, vai trò, quyền' },
  { code: 'academic:read', module: 'academic', description: 'Xem năm học, lớp học, học sinh, giáo viên' },
  { code: 'academic:manage', module: 'academic', description: 'Quản lý và import danh sách lớp/học sinh/giáo viên' },
  { code: 'policy:read', module: 'policy', description: 'Xem chính sách mượn trả thư viện' },
  { code: 'policy:manage', module: 'policy', description: 'Cập nhật hạn mức mượn/gia hạn theo cấp' },
  { code: 'catalog:read', module: 'catalog', description: 'Tra cứu đầu sách và số bản sao khả dụng' },
  { code: 'catalog:manage', module: 'catalog', description: 'Quản lý đầu sách, tác giả, NXB, thể loại' },
  { code: 'inventory:manage', module: 'inventory', description: 'Quản lý bản sao BookCopy và tình trạng vật lý' },
  { code: 'borrow-request:create', module: 'borrowing', description: 'Gửi và hủy yêu cầu mượn sách' },
  { code: 'borrow-request:review', module: 'borrowing', description: 'Duyệt hoặc từ chối yêu cầu mượn' },
  { code: 'circulation:checkout', module: 'borrowing', description: 'Giao sách tại quầy' },
  { code: 'circulation:return', module: 'borrowing', description: 'Xác nhận trả sách và ghi nhận hỏng/mất' },
  { code: 'circulation:renew-request', module: 'borrowing', description: 'Gửi đề nghị gia hạn mượn sách' },
  { code: 'circulation:renew-review', module: 'borrowing', description: 'Duyệt hoặc từ chối yêu cầu gia hạn' },
  { code: 'circulation:read-own', module: 'borrowing', description: 'Xem giao dịch và lịch sử mượn của bản thân' },
  { code: 'circulation:read-all', module: 'borrowing', description: 'Xem toàn bộ giao dịch mượn và danh sách quá hạn' },
  { code: 'notification:read-own', module: 'notifications', description: 'Xem và đánh dấu đã đọc thông báo cá nhân' },
  { code: 'report:read', module: 'reports', description: 'Xem thống kê và báo cáo hoạt động thư viện' },
  { code: 'audit:read', module: 'audit', description: 'Xem nhật ký thao tác hệ thống' },
];

const ROLE_DEFINITIONS: Record<
  'ADMIN' | 'LIBRARIAN' | 'TEACHER' | 'STUDENT',
  { name: string; description: string; permissions: string[] }
> = {
  ADMIN: {
    name: 'Quản trị viên',
    description: 'Quản lý tài khoản, phân quyền, năm học/lớp học, chính sách và audit log',
    permissions: [
      'auth:profile',
      'user:manage',
      'academic:read',
      'academic:manage',
      'policy:read',
      'policy:manage',
      'catalog:read',
      'circulation:read-all',
      'notification:read-own',
      'report:read',
      'audit:read',
    ],
  },
  LIBRARIAN: {
    name: 'Thủ thư',
    description: 'Vận hành danh mục, kho bản sao BookCopy, mượn trả, gia hạn và quá hạn',
    permissions: [
      'auth:profile',
      'academic:read',
      'policy:read',
      'catalog:read',
      'catalog:manage',
      'inventory:manage',
      'borrow-request:review',
      'circulation:checkout',
      'circulation:return',
      'circulation:renew-review',
      'circulation:read-all',
      'notification:read-own',
      'report:read',
    ],
  },
  TEACHER: {
    name: 'Giáo viên',
    description: 'Tra cứu tài liệu giảng dạy, gửi yêu cầu mượn và gia hạn',
    permissions: [
      'auth:profile',
      'catalog:read',
      'borrow-request:create',
      'circulation:renew-request',
      'circulation:read-own',
      'notification:read-own',
    ],
  },
  STUDENT: {
    name: 'Học sinh',
    description: 'Học sinh Tiểu học & THCS tra cứu sách, gửi yêu cầu mượn và theo dõi hạn trả',
    permissions: [
      'auth:profile',
      'catalog:read',
      'borrow-request:create',
      'circulation:renew-request',
      'circulation:read-own',
      'notification:read-own',
    ],
  },
};

async function main() {
  console.log('Seeding School Library Management System (Tiểu học & THCS)...');

  // 1. Seed Permissions & Roles
  const permIdMap = new Map<string, string>();
  for (const p of PERMISSIONS_CATALOG) {
    const row = await prisma.permission.upsert({
      where: { code: p.code },
      update: { module: p.module, description: p.description },
      create: p,
    });
    permIdMap.set(p.code, row.id);
  }

  const roleIdMap = new Map<string, string>();
  for (const [code, def] of Object.entries(ROLE_DEFINITIONS)) {
    const role = await prisma.role.upsert({
      where: { code },
      update: { name: def.name, description: def.description, isSystem: true },
      create: { code, name: def.name, description: def.description, isSystem: true },
    });
    roleIdMap.set(code, role.id);

    for (const permCode of def.permissions) {
      const permissionId = permIdMap.get(permCode);
      if (permissionId) {
        await prisma.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: role.id, permissionId } },
          update: {},
          create: { roleId: role.id, permissionId },
        });
      }
    }
  }

  // 2. Seed Users (Admin, Librarian, 3 Teachers, 6 Students across Tiểu học 1-5 & THCS 6-9)
  const passwordHash = await bcrypt.hash('123456', 10);
  const adminHash = await bcrypt.hash('admin123', 10);

  async function ensureUser(input: {
    username: string;
    email: string;
    fullName: string;
    roleCode: 'ADMIN' | 'LIBRARIAN' | 'TEACHER' | 'STUDENT';
    hash?: string;
  }) {
    const user = await prisma.user.upsert({
      where: { email: input.email },
      update: { fullName: input.fullName, status: UserStatus.ACTIVE },
      create: {
        username: input.username,
        email: input.email,
        fullName: input.fullName,
        passwordHash: input.hash ?? passwordHash,
        status: UserStatus.ACTIVE,
      },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: roleIdMap.get(input.roleCode)! } },
      update: {},
      create: { userId: user.id, roleId: roleIdMap.get(input.roleCode)! },
    });
    return user;
  }

  const admin = await ensureUser({
    username: 'admin',
    email: 'admin@schoollib.vn',
    fullName: 'Quản trị viên Hệ thống',
    roleCode: 'ADMIN',
    hash: adminHash,
  });

  const librarian = await ensureUser({
    username: 'librarian',
    email: 'librarian@schoollib.vn',
    fullName: 'Cô Nguyễn Minh Thư (Thủ thư)',
    roleCode: 'LIBRARIAN',
  });

  // 3. Seed Library Policies (3 configurable target groups)
  const policyConfigs = [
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
  const policyMap = new Map<PolicyTargetGroup, string>();
  for (const cfg of policyConfigs) {
    const p = await prisma.libraryPolicy.upsert({
      where: { targetGroup: cfg.targetGroup },
      update: { ...cfg, updatedBy: admin.id },
      create: { ...cfg, updatedBy: admin.id },
    });
    policyMap.set(cfg.targetGroup, p.id);
  }

  // 4. Seed Academic Years, Teachers & School Classes (Khối 1-5 Tiểu học + Khối 6-9 THCS)
  await prisma.academicYear.upsert({
    where: { code: '2024-2025' },
    update: { isActive: false },
    create: {
      code: '2024-2025',
      name: 'Năm học 2024 - 2025',
      startDate: new Date('2024-09-01'),
      endDate: new Date('2025-05-31'),
      isActive: false,
    },
  });

  const activeYear = await prisma.academicYear.upsert({
    where: { code: '2025-2026' },
    update: { isActive: true },
    create: {
      code: '2025-2026',
      name: 'Năm học 2025 - 2026',
      startDate: new Date('2025-09-01'),
      endDate: new Date('2026-06-30'),
      isActive: true,
    },
  });

  const teacherUsers = [
    {
      username: 'gv_hoanglan',
      email: 'teacher.primary@schoollib.vn',
      fullName: 'Cô Trần Hoàng Lan',
      teacherCode: 'GV-001',
      card: 'LIB-GV-2026-001',
      department: 'Tổ Tiểu học',
      phone: '0901234001',
    },
    {
      username: 'gv_vanminh',
      email: 'teacher.secondary@schoollib.vn',
      fullName: 'Thầy Lê Văn Minh',
      teacherCode: 'GV-002',
      card: 'LIB-GV-2026-002',
      department: 'Tổ Khoa học Tự nhiên',
      phone: '0901234002',
    },
  ];
  const teachers: Array<{ userId: string; teacherId: string }> = [];
  for (const t of teacherUsers) {
    const u = await ensureUser({
      username: t.username,
      email: t.email,
      fullName: t.fullName,
      roleCode: 'TEACHER',
    });
    const teacher = await prisma.teacher.upsert({
      where: { teacherCode: t.teacherCode },
      update: { cardStatus: ReaderCardStatus.ACTIVE, department: t.department },
      create: {
        userId: u.id,
        teacherCode: t.teacherCode,
        libraryCardNumber: t.card,
        department: t.department,
        phone: t.phone,
        cardStatus: ReaderCardStatus.ACTIVE,
      },
    });
    teachers.push({ userId: u.id, teacherId: teacher.id });
  }

  const classSpecs = [
    { name: '3A', gradeLevel: 3, educationLevel: EducationLevel.PRIMARY, homeroomTeacherId: teachers[0].teacherId },
    { name: '5B', gradeLevel: 5, educationLevel: EducationLevel.PRIMARY, homeroomTeacherId: teachers[0].teacherId },
    { name: '6A', gradeLevel: 6, educationLevel: EducationLevel.SECONDARY, homeroomTeacherId: teachers[1].teacherId },
    { name: '8A', gradeLevel: 8, educationLevel: EducationLevel.SECONDARY, homeroomTeacherId: teachers[1].teacherId },
    { name: '9B', gradeLevel: 9, educationLevel: EducationLevel.SECONDARY, homeroomTeacherId: null },
  ];
  const classMap = new Map<string, string>();
  for (const cs of classSpecs) {
    const cls = await prisma.schoolClass.upsert({
      where: { academicYearId_name: { academicYearId: activeYear.id, name: cs.name } },
      update: { gradeLevel: cs.gradeLevel, educationLevel: cs.educationLevel },
      create: {
        academicYearId: activeYear.id,
        name: cs.name,
        gradeLevel: cs.gradeLevel,
        educationLevel: cs.educationLevel,
        homeroomTeacherId: cs.homeroomTeacherId,
      },
    });
    classMap.set(cs.name, cls.id);
  }

  const studentSpecs = [
    {
      username: 'hs_tieu_hoc',
      email: 'student.primary@schoollib.vn',
      fullName: 'Bé Phạm Gia Huy',
      className: '3A',
      studentCode: 'HS-TH-001',
      card: 'LIB-HS-2026-001',
      guardianName: 'Phạm Văn Hùng',
      guardianPhone: '0912345001',
    },
    {
      username: 'hs_bao_ngoc',
      email: 'baongoc.5b@schoollib.vn',
      fullName: 'Nguyễn Bảo Ngọc',
      className: '5B',
      studentCode: 'HS-TH-002',
      card: 'LIB-HS-2026-002',
      guardianName: 'Nguyễn Thị Mai',
      guardianPhone: '0912345002',
    },
    {
      username: 'hs_thcs',
      email: 'student.secondary@schoollib.vn',
      fullName: 'Võ Minh Khôi',
      className: '8A',
      studentCode: 'HS-THCS-001',
      card: 'LIB-HS-2026-101',
      guardianName: 'Võ Quốc Tuấn',
      guardianPhone: '0912345101',
    },
    {
      username: 'hs_thao_vy',
      email: 'thaovy.6a@schoollib.vn',
      fullName: 'Đặng Thảo Vy',
      className: '6A',
      studentCode: 'HS-THCS-002',
      card: 'LIB-HS-2026-102',
      guardianName: 'Đặng Thanh Bình',
      guardianPhone: '0912345102',
    },
  ];
  const studentUsers: Array<{ userId: string; stage: 'PRIMARY' | 'SECONDARY' }> = [];
  for (const st of studentSpecs) {
    const u = await ensureUser({
      username: st.username,
      email: st.email,
      fullName: st.fullName,
      roleCode: 'STUDENT',
    });
    await prisma.student.upsert({
      where: { studentCode: st.studentCode },
      update: { schoolClassId: classMap.get(st.className)! },
      create: {
        userId: u.id,
        schoolClassId: classMap.get(st.className)!,
        studentCode: st.studentCode,
        libraryCardNumber: st.card,
        cardStatus: ReaderCardStatus.ACTIVE,
        guardianName: st.guardianName,
        guardianPhone: st.guardianPhone,
      },
    });
    studentUsers.push({
      userId: u.id,
      stage: st.className === '3A' || st.className === '5B' ? 'PRIMARY' : 'SECONDARY',
    });
  }

  // 5. Seed Categories, Publishers, Authors, Books & BookCopies
  const categories = [
    { code: 'THIEU_NHI', name: 'Truyện Thiếu nhi' },
    { code: 'KHOA_HOC', name: 'Khoa học & Khám phá' },
    { code: 'VAN_HOC', name: 'Văn học Việt Nam' },
    { code: 'KY_NANG', name: 'Kỹ năng sống & Đạo đức' },
    { code: 'THAM_KHAO', name: 'Sách tham khảo THCS' },
  ];
  const catMap = new Map<string, string>();
  for (const c of categories) {
    const row = await prisma.category.upsert({ where: { code: c.code }, update: { name: c.name }, create: c });
    catMap.set(c.code, row.id);
  }

  const publishers = ['NXB Kim Đồng', 'NXB Giáo Dục Việt Nam', 'NXB Trẻ'];
  const pubMap = new Map<string, string>();
  for (const name of publishers) {
    const row = await prisma.publisher.upsert({ where: { name }, update: {}, create: { name } });
    pubMap.set(name, row.id);
  }

  const bookCatalog = [
    {
      isbn: '978-604-2-00001-1',
      title: 'Dế Mèn Phiêu Lưu Ký',
      author: 'Tô Hoài',
      category: 'VAN_HOC',
      publisher: 'NXB Kim Đồng',
      publishYear: 2023,
      gradeMin: 2,
      gradeMax: 7,
      cover: coverUrl('5ZUElJjB3yUk0n5XWv6nJ16VXA5F3XmgQBNcIMC3.webp'),
      copies: [
        { code: 'CP-DM-001', shelf: 'Kệ A1', price: 65000, status: BookCopyStatus.AVAILABLE },
        { code: 'CP-DM-002', shelf: 'Kệ A1', price: 65000, status: BookCopyStatus.BORROWED },
        { code: 'CP-DM-003', shelf: 'Kệ A1', price: 65000, status: BookCopyStatus.RESERVED },
      ],
    },
    {
      isbn: '978-604-2-00002-8',
      title: 'Kính Vạn Hoa - Tập 1: Quý Ròm Thông Minh',
      author: 'Nguyễn Nhật Ánh',
      category: 'THIEU_NHI',
      publisher: 'NXB Kim Đồng',
      publishYear: 2024,
      gradeMin: 3,
      gradeMax: 9,
      cover: coverUrl('DjPZzkegIOvgsvfWi7dD8VlHRPJRfhODwzC5kYSB.webp'),
      copies: [
        { code: 'CP-KVH-001', shelf: 'Kệ A2', price: 78000, status: BookCopyStatus.AVAILABLE },
        { code: 'CP-KVH-002', shelf: 'Kệ A2', price: 78000, status: BookCopyStatus.AVAILABLE },
      ],
    },
    {
      isbn: '978-604-2-00003-5',
      title: '10 Vạn Câu Hỏi Vì Sao - Vũ Trụ & Trái Đất',
      author: 'Nhiều Tác Giả',
      category: 'KHOA_HOC',
      publisher: 'NXB Trẻ',
      publishYear: 2024,
      gradeMin: 1,
      gradeMax: 6,
      cover: coverUrl('c3XbONonuM4vHtlXLvfVyzVsmlLoKeeqbZebZTER.webp'),
      copies: [
        { code: 'CP-10V-001', shelf: 'Kệ B1', price: 95000, status: BookCopyStatus.AVAILABLE },
        { code: 'CP-10V-002', shelf: 'Kệ B1', price: 95000, status: BookCopyStatus.BORROWED },
      ],
    },
    {
      isbn: '978-604-0-00004-2',
      title: 'Bồi Dưỡng Học Sinh Giỏi Toán THCS Tập 1',
      author: 'Nguyễn Đức Tấn',
      category: 'THAM_KHAO',
      publisher: 'NXB Giáo Dục Việt Nam',
      publishYear: 2024,
      gradeMin: 6,
      gradeMax: 9,
      cover: coverUrl('13nl1KcTFIfRjrZfGDPN4wEmcBBBVJG5VkXXSHpO.webp'),
      copies: [
        { code: 'CP-TOAN-001', shelf: 'Kệ C1', price: 88000, status: BookCopyStatus.AVAILABLE },
        { code: 'CP-TOAN-002', shelf: 'Kệ C1', price: 88000, status: BookCopyStatus.DAMAGED },
      ],
    },
    {
      isbn: '978-604-2-00005-9',
      title: 'Kỹ Năng An Toàn Giao Thông & Tự Bảo Vệ',
      author: 'Minh Anh',
      category: 'KY_NANG',
      publisher: 'NXB Giáo Dục Việt Nam',
      publishYear: 2023,
      gradeMin: 1,
      gradeMax: 5,
      cover: coverUrl('2Hy3vdpO1fhZdv8hChiilik6ZenzA0AfiRurgQOR.webp'),
      copies: [
        { code: 'CP-KN-001', shelf: 'Kệ D1', price: 52000, status: BookCopyStatus.AVAILABLE },
        { code: 'CP-KN-002', shelf: 'Kệ D1', price: 52000, status: BookCopyStatus.AVAILABLE },
      ],
    },
    {
      isbn: '978-604-2-00006-6',
      title: 'Đất Rừng Phương Nam',
      author: 'Đoàn Giỏi',
      category: 'VAN_HOC',
      publisher: 'NXB Kim Đồng',
      publishYear: 2022,
      gradeMin: 5,
      gradeMax: 9,
      cover: coverUrl('6BXPgym8mSIrxWe4OobPxQU9O8junyZYNRTOTBe8.webp'),
      copies: [
        { code: 'CP-DRPN-001', shelf: 'Kệ A3', price: 85000, status: BookCopyStatus.AVAILABLE },
        { code: 'CP-DRPN-002', shelf: 'Kệ A3', price: 85000, status: BookCopyStatus.BORROWED },
      ],
    },
  ];

  const createdCopies = new Map<string, { copyId: string; bookId: string }>();
  for (const b of bookCatalog) {
    const book = await prisma.book.upsert({
      where: { isbn: b.isbn },
      update: { title: b.title, coverUrl: b.cover },
      create: {
        isbn: b.isbn,
        title: b.title,
        categoryId: catMap.get(b.category)!,
        publisherId: pubMap.get(b.publisher),
        publishYear: b.publishYear,
        recommendedGradeMin: b.gradeMin,
        recommendedGradeMax: b.gradeMax,
        coverUrl: b.cover,
      },
    });

    let author = await prisma.author.findFirst({ where: { name: b.author } });
    if (!author) author = await prisma.author.create({ data: { name: b.author } });
    await prisma.bookAuthor.upsert({
      where: { bookId_authorId: { bookId: book.id, authorId: author.id } },
      update: {},
      create: { bookId: book.id, authorId: author.id, authorOrder: 1 },
    });

    for (const c of b.copies) {
      const copy = await prisma.bookCopy.upsert({
        where: { copyCode: c.code },
        update: {},
        create: {
          bookId: book.id,
          copyCode: c.code,
          shelfLocation: c.shelf,
          status: c.status,
          condition: c.status === BookCopyStatus.DAMAGED ? BookCopyCondition.DAMAGED : BookCopyCondition.GOOD,
          unitPrice: c.price,
          acquisitionSource: b.publisher,
          acquiredAt: new Date('2025-09-05'),
        },
      });
      createdCopies.set(c.code, { copyId: copy.id, bookId: book.id });
    }
  }

  // 6. Sample Borrow Requests & Borrow Transactions
  const primaryStudentId = studentUsers[0].userId;
  const secondaryStudentId = studentUsers[2].userId;
  const teacherId = teachers[1].userId;

  const reservedCopy = createdCopies.get('CP-DM-003')!;
  const approvedReq = await prisma.borrowRequest.upsert({
    where: { requestCode: 'BR-2026-0001' },
    update: {},
    create: {
      requestCode: 'BR-2026-0001',
      requesterUserId: primaryStudentId,
      reviewedByUserId: librarian.id,
      status: BorrowRequestStatus.APPROVED,
      reviewedAt: new Date(),
      holdExpiresAt: new Date(Date.now() + 2 * 86400000),
      notes: 'Học sinh mượn đọc cuối tuần',
    },
  });
  await prisma.borrowRequestItem.upsert({
    where: { borrowRequestId_bookId: { borrowRequestId: approvedReq.id, bookId: reservedCopy.bookId } },
    update: {},
    create: {
      borrowRequestId: approvedReq.id,
      bookId: reservedCopy.bookId,
      quantity: 1,
      assignedCopyId: reservedCopy.copyId,
    },
  });

  const pendingBook = createdCopies.get('CP-KVH-001')!;
  const pendingReq = await prisma.borrowRequest.upsert({
    where: { requestCode: 'BR-2026-0002' },
    update: {},
    create: {
      requestCode: 'BR-2026-0002',
      requesterUserId: secondaryStudentId,
      status: BorrowRequestStatus.PENDING,
      notes: 'Đặt mượn giờ ra chơi',
    },
  });
  await prisma.borrowRequestItem.upsert({
    where: { borrowRequestId_bookId: { borrowRequestId: pendingReq.id, bookId: pendingBook.bookId } },
    update: {},
    create: {
      borrowRequestId: pendingReq.id,
      bookId: pendingBook.bookId,
      quantity: 1,
    },
  });

  // Active loan with pending renewal request
  const activeCopy1 = createdCopies.get('CP-DM-002')!;
  const activeTx = await prisma.borrowTransaction.upsert({
    where: { transactionCode: 'BT-2026-0001' },
    update: {},
    create: {
      transactionCode: 'BT-2026-0001',
      borrowerUserId: secondaryStudentId,
      librarianUserId: librarian.id,
      policyId: policyMap.get(PolicyTargetGroup.SECONDARY_STUDENT)!,
      borrowDate: new Date(Date.now() - 5 * 86400000),
      dueDate: new Date(Date.now() + 9 * 86400000),
      status: BorrowTransactionStatus.BORROWED,
      renewalRequestStatus: RenewalRequestStatus.PENDING,
      renewalRequestedAt: new Date(),
      notes: 'Phiếu mượn mẫu đang chờ duyệt gia hạn',
    },
  });
  await prisma.borrowItem.upsert({
    where: { borrowTransactionId_bookCopyId: { borrowTransactionId: activeTx.id, bookCopyId: activeCopy1.copyId } },
    update: {},
    create: {
      borrowTransactionId: activeTx.id,
      bookCopyId: activeCopy1.copyId,
      status: BorrowItemStatus.BORROWED,
    },
  });

  // Overdue loan sample
  const overdueCopy = createdCopies.get('CP-DRPN-002')!;
  const overdueTx = await prisma.borrowTransaction.upsert({
    where: { transactionCode: 'BT-2026-0002' },
    update: {},
    create: {
      transactionCode: 'BT-2026-0002',
      borrowerUserId: teacherId,
      librarianUserId: librarian.id,
      policyId: policyMap.get(PolicyTargetGroup.TEACHER)!,
      borrowDate: new Date(Date.now() - 35 * 86400000),
      dueDate: new Date(Date.now() - 5 * 86400000),
      status: BorrowTransactionStatus.OVERDUE,
      notes: 'Giáo viên mượn học liệu giảng dạy (đã quá hạn)',
    },
  });
  await prisma.borrowItem.upsert({
    where: { borrowTransactionId_bookCopyId: { borrowTransactionId: overdueTx.id, bookCopyId: overdueCopy.copyId } },
    update: {},
    create: {
      borrowTransactionId: overdueTx.id,
      bookCopyId: overdueCopy.copyId,
      status: BorrowItemStatus.OVERDUE,
    },
  });

  // Notifications & Audit Log
  await prisma.notification.createMany({
    data: [
      {
        userId: primaryStudentId,
        type: NotificationType.SUCCESS,
        eventType: 'BORROW_APPROVED',
        title: 'Yêu cầu mượn sách đã được duyệt',
        message: 'Phiếu BR-2026-0001 (Dế Mèn Phiêu Lưu Ký) đã giữ chỗ sẵn cho em tại quầy thư viện.',
        referenceType: 'BorrowRequest',
        referenceId: approvedReq.id,
      },
      {
        userId: teacherId,
        type: NotificationType.WARNING,
        eventType: 'OVERDUE',
        title: 'Nhắc trả sách quá hạn',
        message: 'Phiếu mượn BT-2026-0002 (Đất Rừng Phương Nam) đã quá hạn trả 5 ngày.',
        referenceType: 'BorrowTransaction',
        referenceId: overdueTx.id,
      },
    ],
    skipDuplicates: true,
  });

  console.log('Seed completed cleanly for School LMS (Tiểu học & THCS).');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
