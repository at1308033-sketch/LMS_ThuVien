import {
  PrismaClient,
  UserRole,
  BookStatus,
  ReaderType,
  ReaderStatus,
  LoanStatus,
  FineStatus,
  SupplierStatus,
  NotificationType,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const coverUrl = (filename: string) => `/covers/${filename}`;

async function main() {
  console.log('Seeding LMS ThuVien database (NeonDB PostgreSQL)...');

  // 1. Seed Users (Admin & Librarian)
  const adminPasswordHash = await bcrypt.hash('admin123', 10);
  const librarianPasswordHash = await bcrypt.hash('123456', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@library.vn' },
    update: { name: 'Quản trị viên', role: UserRole.ADMIN },
    create: {
      name: 'Quản trị viên',
      email: 'admin@library.vn',
      passwordHash: adminPasswordHash,
      role: UserRole.ADMIN,
    },
  });

  const librarian = await prisma.user.upsert({
    where: { email: 'librarian@library.vn' },
    update: { name: 'Thủ thư chính', role: UserRole.LIBRARIAN },
    create: {
      name: 'Thủ thư chính',
      email: 'librarian@library.vn',
      passwordHash: librarianPasswordHash,
      role: UserRole.LIBRARIAN,
    },
  });

  // 2. Seed Suppliers
  const suppliersData = [
    {
      id: 'SUP-001',
      name: 'Nhà xuất bản Giáo Dục Việt Nam',
      contact: 'Nguyễn Mai Anh',
      phone: '028 3822 1122',
      email: 'sales@nxbgd.vn',
      bookCount: 420,
      status: SupplierStatus.ACTIVE,
    },
    {
      id: 'SUP-002',
      name: 'Nhà sách Trí Tuệ',
      contact: 'Trần Hoàng Nam',
      phone: '024 5566 7788',
      email: 'partner@tritue.vn',
      bookCount: 280,
      status: SupplierStatus.ACTIVE,
    },
    {
      id: 'SUP-003',
      name: 'NXB Khoa Học & Kỹ Thuật',
      contact: 'Lê Minh Quân',
      phone: '028 3910 4455',
      email: 'contact@nxbkhkt.vn',
      bookCount: 150,
      status: SupplierStatus.PAUSED,
    },
  ];

  for (const s of suppliersData) {
    await prisma.supplier.upsert({
      where: { id: s.id },
      update: s,
      create: s,
    });
  }

  // 3. Seed Books (25 titles preserved from legacy LMS_ThuVien)
  const booksData = [
    {
      code: 'BK-1459',
      cover: coverUrl('5ZUElJjB3yUk0n5XWv6nJ16VXA5F3XmgQBNcIMC3.webp'),
      title: 'Bài Tập Ngữ Văn 12 - Tập 2',
      author: 'Nhiều Tác Giả',
      category: 'Văn học',
      publishYear: 2024,
      status: BookStatus.BORROWED,
      supplierId: 'SUP-001',
    },
    {
      code: 'BK-2531',
      cover: coverUrl('DjPZzkegIOvgsvfWi7dD8VlHRPJRfhODwzC5kYSB.webp'),
      title: 'Chuyên Đề Học Tập Sinh Học 10 (Kết Nối Trí Thức)',
      author: 'Nhiều Tác Giả',
      category: 'Khoa học',
      publishYear: 2024,
      status: BookStatus.BORROWED,
      supplierId: 'SUP-001',
    },
    {
      code: 'BK-3460',
      cover: coverUrl('c3XbONonuM4vHtlXLvfVyzVsmlLoKeeqbZebZTER.webp'),
      title: 'Tập Bản Đồ Và Tư Liệu Lịch Sử 11',
      author: 'Nhiều Tác Giả',
      category: 'Lịch sử',
      publishYear: 2023,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-001',
    },
    {
      code: 'BK-3726',
      cover: coverUrl('13nl1KcTFIfRjrZfGDPN4wEmcBBBVJG5VkXXSHpO.webp'),
      title: 'Mĩ thuật 10',
      author: 'Bộ Giáo Dục Và Đào Tạo',
      category: 'Nghệ thuật',
      publishYear: 2023,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-001',
    },
    {
      code: 'BK-3946',
      cover: coverUrl('6BXPgym8mSIrxWe4OobPxQU9O8junyZYNRTOTBe8.webp'),
      title: 'Bài Tập Ngữ Văn 11 - Tập 2',
      author: 'Nhiều Tác Giả',
      category: 'Văn học',
      publishYear: 2023,
      status: BookStatus.MAINTENANCE,
      supplierId: 'SUP-001',
    },
    {
      code: 'BK-4138',
      cover: coverUrl('tjvwn9Gmv0EzVDNLCgl3yVOuYBacZd33vBWT21iI.webp'),
      title: 'Giáo Dục Kinh Tế Và Pháp Luật 10',
      author: 'Bộ Giáo Dục Và Đào Tạo',
      category: 'Kỹ năng mềm',
      publishYear: 2024,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-001',
    },
    {
      code: 'BK-4983',
      cover: coverUrl('9bVFlKtggw95Q2TYSNTgkG02YpxwrjVWyxGBXVAf.webp'),
      title: 'Tập Bản Đồ Địa Lí 11',
      author: 'Nhiều Tác Giả',
      category: 'Lịch sử',
      publishYear: 2023,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-001',
    },
    {
      code: 'BK-5031',
      cover: coverUrl('l72ym68LNDLCyip2qc2DTm5zJ3WRg5hEDXfpvqPQ.webp'),
      title: 'Tiếng Anh 12 - C21 Smart - WorkBook (2024)',
      author: 'Lê Hoàng Dũng, Quản Lê Duy, Trần Thị Minh Phượng, Trịnh Quốc Anh',
      category: 'Ngoại ngữ',
      publishYear: 2024,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-002',
    },
    {
      code: 'BK-5040',
      cover: coverUrl('K9K42CpoqDtTBXD4Ev8vtAQj6u3GVNZhuP9cAiFa.webp'),
      title: 'Tiếng Anh 11 - C21 Smart',
      author: 'Lê Hoàng Dũng, Quản Lê Duy, Trần Thị Minh Phượng, Trịnh Quốc Anh',
      category: 'Ngoại ngữ',
      publishYear: 2024,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-002',
    },
    {
      code: 'BK-5142',
      cover: coverUrl('DlOFw04zoTxjSdyVXvsLpXX8kB1n4t7vzBLrdsHo.webp'),
      title: 'Hoạt Động Trải Nghiệm, Hướng Nghiệp 10 (Kết Nối)',
      author: 'Bộ Giáo Dục Và Đào Tạo',
      category: 'Kỹ năng mềm',
      publishYear: 2023,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-001',
    },
    {
      code: 'BK-5706',
      cover: coverUrl('jK8NnTPIkFV3nJyPzalBxkSZqYIgZfLIbVj6nR3g.webp'),
      title: 'Giáo Dục Văn Hóa - Nghệ Thuật - Lớp 11',
      author: 'Nhiều Tác Giả',
      category: 'Nghệ thuật',
      publishYear: 2023,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-002',
    },
    {
      code: 'BK-5782',
      cover: coverUrl('58AMnc2EAnptfKUV7KgH07YLlDVc9D8s80JaQF9p.webp'),
      title: 'Chuyên đề Toán 10',
      author: 'Bộ Giáo Dục Và Đào Tạo',
      category: 'Kỹ thuật',
      publishYear: 2023,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-001',
    },
    {
      code: 'BK-5811',
      cover: coverUrl('dpYju6nwOgEEtYFPr1YyIKJvTgV2zYFcSMPxzZrG.webp'),
      title: 'Chuyên Đề Học Tập Âm Nhạc 11',
      author: 'Phạm Phương Hoa, Trần Thị Thu Hà, Phạm Hoàng Trung, Nguyễn Quang Tùng',
      category: 'Nghệ thuật',
      publishYear: 2024,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-002',
    },
    {
      code: 'BK-6008',
      cover: coverUrl('WyaW5CJLeqHSUILVpuVnyhLAsZOlYpDhLgo1FzLQ.webp'),
      title: '165 Bài Văn Mẫu Chọn Lọc Lớp 11',
      author: 'Thái Quang Vinh',
      category: 'Văn học',
      publishYear: 2023,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-002',
    },
    {
      code: 'BK-6568',
      cover: coverUrl('ZdjE0cnAIMnlp9i7EenykC2fvlQeTxyBNbMucA3G.webp'),
      title: "Tiếng Anh 10 - C21 Smart - Student's Book",
      author: 'Nhiều Tác Giả',
      category: 'Ngoại ngữ',
      publishYear: 2024,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-002',
    },
    {
      code: 'BK-6844',
      cover: coverUrl('TvFy1sNb7DUinm8rClGTf1CsZegVu386p3ojaVYY.webp'),
      title: 'Chuyên Đề Học Tập Hóa Học 10 (Kết Nối Trí Thức)',
      author: 'Nhiều Tác Giả',
      category: 'Khoa học',
      publishYear: 2024,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-001',
    },
    {
      code: 'BK-6941',
      cover: coverUrl('2Hy3vdpO1fhZdv8hChiilik6ZenzA0AfiRurgQOR.webp'),
      title: 'Mĩ Thuật 10 - Thiết Kế Mĩ Thuật Sân Khấu, Điện Ảnh',
      author: 'Nhiều Tác Giả',
      category: 'Nghệ thuật',
      publishYear: 2024,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-002',
    },
    {
      code: 'BK-7614',
      cover: coverUrl('fT9frlP2WZbLpbMKqUfTvrl9LjzKSOXDoIelqXY8.webp'),
      title: 'Bài Tập Giáo Dục Kinh Tế Và Pháp Luật 12',
      author: 'Nhiều Tác Giả',
      category: 'Kỹ năng mềm',
      publishYear: 2024,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-001',
    },
    {
      code: 'BK-7908',
      cover: coverUrl('CVIz3a6QZOi7WWL10AFCu1YOWnI9KXRIFjNcQVGA.webp'),
      title: 'Chuyên Đề Học Tập Công Nghệ 11 - Công Nghệ Cơ Khí',
      author: 'Nhiều Tác Giả',
      category: 'Kỹ thuật',
      publishYear: 2024,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-003',
    },
    {
      code: 'BK-8263',
      cover: coverUrl('XVoUPNqqvYkGVKJu8DQsn2vdvlkZsp67lSZhX80p.jpg'),
      title: 'Tập Bản Đồ Và Tư Liệu Lịch Sử 10',
      author: 'Nhiều Tác Giả',
      category: 'Lịch sử',
      publishYear: 2023,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-001',
    },
    {
      code: 'BK-8663',
      cover: coverUrl('HrDSAjdh6TEbPShZaLGyq6Gk6b9f8OgonPVHqsE1.webp'),
      title: 'Mĩ Thuật 10 - Điêu Khắc',
      author: 'Nhiều Tác Giả',
      category: 'Nghệ thuật',
      publishYear: 2023,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-002',
    },
    {
      code: 'BK-8888',
      cover: coverUrl('2uguL1D0t2okOknAypb0RJ1dS5o0dxlrqYMxAuAJ.webp'),
      title: 'Chuyên Đề Học Tập Công Nghệ 12 - Lâm Nghiệp - Thủy Sản',
      author: 'Nhiều Tác Giả',
      category: 'Kỹ thuật',
      publishYear: 2024,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-003',
    },
    {
      code: 'BK-9135',
      cover: coverUrl('kKEgIIa3JP8qdUk69VFujqGMnIEpyvfbk9q9fIEK.webp'),
      title: 'Toán Lớp 10 - Tập 1',
      author: 'Bộ Giáo Dục Và Đào Tạo',
      category: 'Kỹ thuật',
      publishYear: 2023,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-001',
    },
    {
      code: 'BK-9292',
      cover: coverUrl('atR3B5ikZbjLrXN4TrTxCMv4Fs6r3c5WOHDMlhDu.webp'),
      title: 'Mĩ Thuật 12 - Thiết Kế Mĩ Thuật Đa Phương Tiện',
      author: 'Nhiều Tác Giả',
      category: 'Nghệ thuật',
      publishYear: 2024,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-002',
    },
    {
      code: 'BK-9594',
      cover: coverUrl('kOMPrdYY8TyJ2JTqd9191xc4xk8ona0v7AUmU4jd.webp'),
      title: 'Giáo Dục Kinh Tế Và Pháp Luật 11 (Kết Nối Tri Thức)',
      author: 'Bộ Giáo Dục Và Đào Tạo',
      category: 'Kỹ năng mềm',
      publishYear: 2024,
      status: BookStatus.AVAILABLE,
      supplierId: 'SUP-001',
    },
  ];

  for (const b of booksData) {
    await prisma.book.upsert({
      where: { code: b.code },
      update: b,
      create: b,
    });
  }

  // 4. Seed Readers (University Students & Lecturers)
  const readersData = [
    {
      id: 'RD-2668',
      name: 'Bùi Ngọc Hội',
      card: 'LIB-2026-422',
      studentCode: '22110422',
      faculty: 'Công nghệ Thông tin',
      phone: '0903778678',
      email: 'hoi@gmail.com',
      type: ReaderType.STUDENT,
      status: ReaderStatus.LOCKED,
    },
    {
      id: 'RD-5431',
      name: 'Tạ Xuân Bắc',
      card: 'LIB-2026-346',
      studentCode: '22110346',
      faculty: 'Công nghệ Thông tin',
      phone: '0902882781',
      email: 'bac@gmail.com',
      type: ReaderType.STUDENT,
      status: ReaderStatus.ACTIVE,
    },
    {
      id: 'RD-6530',
      name: 'Nguyễn Anh Long',
      card: 'LIB-2026-141',
      studentCode: '22110141',
      faculty: 'Điện - Điện tử',
      phone: '0909652112',
      email: 'long@gmail.com',
      type: ReaderType.STUDENT,
      status: ReaderStatus.ACTIVE,
    },
    {
      id: 'RD-7722',
      name: 'Huỳnh Xuân Phụng',
      card: 'LIB-2026-575',
      studentCode: null,
      faculty: 'Khoa Công nghệ Thông tin',
      phone: '0933874081',
      email: 'phung@gmail.com',
      type: ReaderType.LECTURER,
      status: ReaderStatus.ACTIVE,
    },
    {
      id: 'RD-8530',
      name: 'Phan Anh Tuấn',
      card: 'LIB-2026-902',
      studentCode: '22110902',
      faculty: 'Công nghệ Thông tin',
      phone: '0906772981',
      email: 'tuan@gmail.com',
      type: ReaderType.STUDENT,
      status: ReaderStatus.ACTIVE,
    },
  ];

  for (const r of readersData) {
    await prisma.reader.upsert({
      where: { id: r.id },
      update: r,
      create: r,
    });
  }

  // 4b. Seed Student User accounts linked 1-to-1 with Student Reader cards
  const studentPasswordHash = await bcrypt.hash('123456', 10);
  await prisma.user.upsert({
    where: { email: 'bac@gmail.com' },
    update: {
      name: 'Tạ Xuân Bắc',
      role: UserRole.STUDENT,
      isActive: true,
      readerId: 'RD-5431',
    },
    create: {
      name: 'Tạ Xuân Bắc',
      email: 'bac@gmail.com',
      passwordHash: studentPasswordHash,
      role: UserRole.STUDENT,
      isActive: true,
      readerId: 'RD-5431',
    },
  });
  await prisma.user.upsert({
    where: { email: 'tuan@gmail.com' },
    update: {
      name: 'Phan Anh Tuấn',
      role: UserRole.STUDENT,
      isActive: true,
      readerId: 'RD-8530',
    },
    create: {
      name: 'Phan Anh Tuấn',
      email: 'tuan@gmail.com',
      passwordHash: studentPasswordHash,
      role: UserRole.STUDENT,
      isActive: true,
      readerId: 'RD-8530',
    },
  });

  // 5. Seed Loans & LoanItems
  const today = new Date();
  const daysAgo = (n: number) => new Date(today.getTime() - n * 86400000);
  const daysFromNow = (n: number) => new Date(today.getTime() + n * 86400000);

  const loansData = [
    {
      id: 'LN-2862',
      readerId: 'RD-5431',
      createdById: librarian.id,
      loanDate: daysAgo(5),
      dueDate: daysFromNow(9),
      status: LoanStatus.BORROWED,
      bookCodes: ['BK-2531'],
    },
    {
      id: 'LN-6473',
      readerId: 'RD-6530',
      createdById: admin.id,
      loanDate: daysAgo(18),
      dueDate: daysAgo(4),
      status: LoanStatus.OVERDUE,
      bookCodes: ['BK-1459'],
    },
    {
      id: 'LN-1022',
      readerId: 'RD-7722',
      createdById: librarian.id,
      loanDate: daysAgo(35),
      dueDate: daysAgo(21),
      returnDate: daysAgo(22),
      status: LoanStatus.RETURNED,
      bookCodes: ['BK-5782', 'BK-9135'],
    },
    {
      id: 'LN-1021',
      readerId: 'RD-8530',
      createdById: librarian.id,
      loanDate: daysAgo(60),
      dueDate: daysAgo(46),
      returnDate: daysAgo(47),
      status: LoanStatus.RETURNED,
      bookCodes: ['BK-3460'],
    },
  ];

  for (const l of loansData) {
    await prisma.loan.upsert({
      where: { id: l.id },
      update: {
        status: l.status,
        loanDate: l.loanDate,
        dueDate: l.dueDate,
        returnDate: l.returnDate ?? null,
      },
      create: {
        id: l.id,
        readerId: l.readerId,
        createdById: l.createdById,
        loanDate: l.loanDate,
        dueDate: l.dueDate,
        returnDate: l.returnDate ?? null,
        status: l.status,
        items: {
          create: l.bookCodes.map((bookCode) => ({
            bookCode,
            returnedAt: l.returnDate ?? null,
          })),
        },
      },
    });
  }

  // 6. Seed Fines
  await prisma.fine.upsert({
    where: { id: 'FN-1001' },
    update: {},
    create: {
      id: 'FN-1001',
      loanId: 'LN-6473',
      readerId: 'RD-6530',
      amount: 20000,
      reason: 'Trả sách quá hạn 4 ngày (5.000đ/ngày - Sinh viên)',
      status: FineStatus.UNPAID,
      issuedDate: today,
    },
  });

  await prisma.fine.upsert({
    where: { id: 'FN-1000' },
    update: {},
    create: {
      id: 'FN-1000',
      loanId: 'LN-1021',
      readerId: 'RD-8530',
      amount: 15000,
      reason: 'Làm quăn bìa tài liệu',
      status: FineStatus.PAID,
      issuedDate: daysAgo(40),
      paidAt: daysAgo(39),
    },
  });

  // 7. Seed Notifications
  const notificationsData = [
    {
      id: 'NT-1001',
      title: 'Khởi tạo hệ thống thành công',
      message: 'Hệ thống LMS Thư Viện (Next.js + NestJS + NeonDB) đã sẵn sàng hoạt động.',
      type: NotificationType.SUCCESS,
      isRead: false,
    },
    {
      id: 'NT-1002',
      title: 'Phiếu mượn quá hạn',
      message: 'Phiếu mượn LN-6473 của độc giả Nguyễn Anh Long đã quá hạn trả 4 ngày.',
      type: NotificationType.WARNING,
      isRead: false,
    },
    {
      id: 'NT-1003',
      title: 'Sách đang bảo trì',
      message: 'Tài liệu BK-3946 (Bài Tập Ngữ Văn 11 - Tập 2) đang ở trạng thái bảo trì.',
      type: NotificationType.INFO,
      isRead: true,
    },
  ];

  for (const n of notificationsData) {
    await prisma.notification.upsert({
      where: { id: n.id },
      update: {},
      create: n,
    });
  }

  // 8. Seed Audit Logs
  const auditLogsData = [
    {
      id: 'AL-1001',
      action: 'Khởi tạo dữ liệu',
      details: 'Seed 25 đầu sách, 5 độc giả, 3 nhà cung cấp và 4 phiếu mượn mẫu',
      actorName: admin.name,
      actorEmail: admin.email,
      userId: admin.id,
    },
    {
      id: 'AL-1002',
      action: 'Tạo phiếu mượn',
      details: 'Phiếu mượn: LN-2862 - Độc giả: Tạ Xuân Bắc',
      actorName: librarian.name,
      actorEmail: librarian.email,
      userId: librarian.id,
    },
  ];

  for (const al of auditLogsData) {
    await prisma.auditLog.upsert({
      where: { id: al.id },
      update: {},
      create: al,
    });
  }

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
