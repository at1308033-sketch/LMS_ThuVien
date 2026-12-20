# School Library Management System: Hệ thống Quản lý Thư viện Trường Tiểu học & THCS

![Next.js](https://img.shields.io/badge/Frontend-Next.js%2015%20%7C%20React%2019-000000?style=flat-square&logo=nextdotjs)
![NestJS](https://img.shields.io/badge/Backend-NestJS%2011%20%7C%20TypeScript%205.8-E0234E?style=flat-square&logo=nestjs)
![Prisma](https://img.shields.io/badge/ORM-Prisma%206%20%7C%20NeonDB%20PostgreSQL-2D3748?style=flat-square&logo=prisma)
![Vercel](https://img.shields.io/badge/Deploy-Vercel%20(sin1%20Singapore)-000000?style=flat-square&logo=vercel)
![Jest](https://img.shields.io/badge/Tests-8%2F8%20Suites%20%7C%2023%2F23%20PASS-16A34A?style=flat-square&logo=jest)

Đồ án môn **Thiết kế Phần mềm Hướng Đối tượng (OOAD / OOP)**. Hệ thống quản lý thư viện thuần phần mềm cho môi trường Trường Tiểu học (Khối 1-5) và Trung học cơ sở (Khối 6-9), triển khai kiến trúc Modular Monolith + 4-Layer Pure OOP trên `backend/` (NestJS 11 + Prisma 6 + NeonDB PostgreSQL) và `frontend/` (Next.js 15 App Router + Tailwind CSS 3.4).

## 1. Phạm vi & 4 Tác nhân Hệ thống

- **Administrator (Quản trị viên)**: Quản lý tài khoản và ma trận phân quyền RBAC (`Role` / `Permission`), quản lý năm học, khối/lớp học (`1..9`), tạo và import hàng loạt học sinh theo lớp, quản lý giáo viên, cấu hình chính sách thư viện động (`LibraryPolicy`) và tra cứu `AuditLog`.
- **Librarian (Thủ thư)**: Quản lý danh mục đầu sách (`Book`, `Author`, `Publisher`, `Category`), quản lý từng bản sao vật lý (`BookCopy` với `copyCode`), duyệt/từ chối `BorrowRequest`, giao sách (`BorrowTransaction`), xác nhận trả sách (tốt/cũ/hư hỏng/mất), duyệt gia hạn 2 bước, quét quá hạn và xem báo cáo.
- **Teacher (Giáo viên)**: Đăng nhập, cập nhật hồ sơ, tra cứu học liệu và số bản sao sẵn sàng, gửi yêu cầu mượn, theo dõi phiếu mượn và gửi đề nghị gia hạn chờ thủ thư duyệt.
- **Student (Học sinh Tiểu học & THCS)**: Giao diện tự phục vụ thích ứng theo cấp học (`PRIMARY` khối 1-5 trực quan dễ đọc vs `SECONDARY` khối 6-9 lọc đa tiêu chí), tra cứu sách, gửi/hủy yêu cầu mượn, theo dõi hạn trả và gửi yêu cầu gia hạn.

## 2. Kiến trúc Hướng đối tượng (Pure OOP & Layered Modular Monolith)

Hệ thống giữ cấu trúc 2 gói `backend/` và `frontend/` tương thích Dual Vercel `sin1`:
- **Pure OOP Domain Core ([`backend/src/core/domain/`](./backend/src/core/domain))**: Domain Entities (`UserEntity`, `StudentEntity`, `TeacherEntity`, `SchoolClassEntity`, `BookEntity`, `BookCopyEntity`, `BorrowRequestEntity`, `BorrowTransactionEntity`, `LibraryPolicyEntity`), Value Objects (`LibraryCardNumber`, `CopyBarcode`), Strategies (`IBorrowPolicyStrategy`, `IViolationPolicyStrategy`), `DomainException` và các Repository Ports hoàn toàn thuần TypeScript, không import `@nestjs/*` hay `@prisma/client`.
- **3 vòng đời trạng thái tách biệt**:
  - `BorrowRequestStatus`: `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`
  - `BorrowTransactionStatus`: `BORROWED`, `OVERDUE`, `RETURNED`, `LOST`
  - `BookCopyStatus`: `AVAILABLE`, `RESERVED`, `BORROWED`, `DAMAGED`, `LOST`
- **Tính toàn vẹn giao dịch**: Duyệt giữ chỗ (`SKIP LOCKED`), giao sách và trả sách chạy qua `IUnitOfWork` (`prisma.$transaction`), kết hợp Partial Unique Index `uq_borrow_items_active_copy` ở PostgreSQL chống mượn trùng bản sao.

## 3. Bộ Tài liệu Phân tích, UML & Cơ sở dữ liệu

| Tài liệu | Nội dung chính |
| --- | --- |
| [`docs/requirements/requirements-and-use-cases.md`](./docs/requirements/requirements-and-use-cases.md) | Phân tích yêu cầu `FR-01`..`FR-07`, `BR-01`..`BR-10`, ma trận RBAC 4 tác nhân, Use Case Diagram, 3 State Machines & Activity Diagrams. |
| [`docs/uml/domain-model-and-class-diagram.md`](./docs/uml/domain-model-and-class-diagram.md) | Mô hình OOA, Composition over Inheritance (`IBorrowerProfile`), phân tích SOLID & Design Patterns, 2 Mermaid Class Diagrams. |
| [`docs/uml/sequence-diagrams.md`](./docs/uml/sequence-diagrams.md) | 7 Mermaid Sequence Diagrams (Đăng nhập RBAC, Tra cứu, Gửi yêu cầu, Duyệt giữ chỗ, Giao sách, Trả & Hỏng/Mất, Gia hạn 2 bước). |
| [`docs/database/database-design-and-erd.md`](./docs/database/database-design-and-erd.md) | Chuẩn hóa 3NF (22 bảng, 11 enum), Mermaid ERD, chiến lược chỉ mục NeonDB & di trú dữ liệu từ lược đồ 10 bảng cũ. |
| [`docs/architecture/architecture-and-components.md`](./docs/architecture/architecture-and-components.md) | Kiến trúc 4 tầng DIP, Component Diagram, giao diện theo lứa tuổi, Deployment Diagram Dual Vercel `sin1` & lộ trình triển khai. |
| [`docs/adr/0004-school-lms-domain-redesign.md`](./docs/adr/0004-school-lms-domain-redesign.md) | Ghi nhận các quyết định thiết kế đã thống nhất cho bản School LMS (Tiểu học & THCS). |
| [`docs/qa/test-report.md`](./docs/qa/test-report.md) | Kết quả Jest (8/8 suites, 23/23 tests pass), kết quả build Next.js (22 routes) và NestJS. |

## 4. Cài đặt Local, Di trú Dữ liệu Cũ & Tài khoản Mẫu

### Chạy local & nạp dữ liệu trên Windows PowerShell

```powershell
# 1. Cài đặt dependencies & tạo Prisma Client
cd backend; npm install; npm run prisma:generate

# 2A. Nếu nâng cấp từ NeonDB cũ (10 bảng) và muốn bảo toàn dữ liệu sang 22 bảng:
# Thực thi file backend/prisma/neon_school_lms_migration.sql trên Neon SQL Editor hoặc psql, sau đó chạy:
npx tsx prisma/migrate-legacy-to-school-lms.ts
npx tsx prisma/seed.ts

# 2B. Nếu khởi tạo NeonDB mới hoàn toàn:
npm run prisma:push; npm run prisma:seed

# 3. Khởi động Backend & Frontend ở 2 terminal
cd backend; npm run start:dev
cd frontend; npm install; npm run dev
```

### Tài khoản mẫu kiểm thử 4 vai trò (sau khi chạy `seed.ts`)

| Vai trò | Email đăng nhập | Mật khẩu | Ghi chú |
| --- | --- | --- | --- |
| Quản trị viên (`ADMIN`) | `admin@schoollib.vn` | `admin123` | Học vụ (`/academic`), Import HS theo lớp, Chính sách (`/policies`), RBAC (`/users`), Audit Log |
| Thủ thư (`LIBRARIAN`) | `librarian@schoollib.vn` | `123456` | Đầu sách (`/catalog`), Kho bản sao (`/inventory`), Duyệt mượn (`/borrow-requests`), Quầy (`/circulation`) |
| Giáo viên (`TEACHER`) | `teacher.secondary@schoollib.vn` | `123456` | Cổng giáo viên (`/portal/teacher`), tra cứu học liệu, gửi yêu cầu mượn & xin gia hạn |
| Học sinh Tiểu học (Lớp 3A) | `student.primary@schoollib.vn` | `123456` | Cổng Tiểu học (`/portal/student`) tối giản trực quan, hạn mức khối Tiểu học |
| Học sinh THCS (Lớp 8A) | `student.secondary@schoollib.vn` | `123456` | Cổng THCS (`/portal/student`) lọc đa tiêu chí, hạn mức khối THCS |
