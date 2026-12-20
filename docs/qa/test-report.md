# Báo cáo Kiểm thử Tự động & QA: School Library Management System (Tiểu học & THCS)

Tổng hợp kết quả chạy Jest Unit/Integration Tests, kết quả biên dịch Next.js 15 App Router và NestJS 11 cho phiên bản School LMS (4 vai trò, 22 bảng, Pure OOP Domain Core).

## 1. Kết quả Kiểm tra Tự động Mới nhất

| Hạng mục | Lệnh chạy | Kết quả | Chi tiết đo được |
| --- | --- | :---: | --- |
| Prisma Schema Validation | `cd backend; npx prisma validate` | PASS | 22 bảng và 11 enum hợp lệ (`prisma/schema.prisma`) |
| Prisma & NestJS Build | `cd backend; npm run build` | PASS | `prisma generate` + `nest build` thành công không lỗi TypeScript |
| Backend Jest Tests | `cd backend; npm test` | PASS | 8/8 test suites, 23/23 tests pass |
| Frontend Production Build | `cd frontend; npm run build` | PASS | 22 App Router routes (`Generating static pages (24/24)`), ESLint & TypeScript sạch |

## 2. Ánh xạ 8 Jest Test Suites với Thiết kế OOAD & Business Rules

| # | File test (`backend/src/`) | Đối tượng kiểm chứng | Quy tắc / Kịch bản đã kiểm tra |
| :-: | --- | --- | --- |
| 1 | `core/factories/domain-id.factory.spec.ts` | `DomainIdFactory` (Factory) | Sinh mã định danh nghiệp vụ theo năm (`BR-`, `BT-`, `HS-`), số thẻ `LIB-HS-YYYY-XXXX` / `LIB-GV-YYYY-XXXX`, và mã bản sao `CopyBarcode`. |
| 2 | `core/domain/entities/catalog.entity.spec.ts` | `BookEntity` & `BookCopyEntity` | Kiểm tra dải khối khuyến nghị (1..9), chuyển 5 trạng thái `BookCopy` (`AVAILABLE`, `RESERVED`, `BORROWED`, `DAMAGED`, `LOST`) theo `BR-03` & `BR-07`, và phục hồi bản sao hư hỏng. |
| 3 | `core/domain/entities/borrowing.entity.spec.ts` | `BorrowRequestEntity` & `BorrowTransactionEntity` | Kiểm tra `approve`/`reject`/owner-only `cancel`, trả từng cuốn & chặn trả trùng (`BR-05`), và quy trình gia hạn 2 bước do thủ thư duyệt (`UC-12`, `BR-06`). |
| 4 | `core/domain/strategies/policy-strategies.spec.ts` | `ConfigurableBorrowPolicyStrategy` & `SchoolViolationPolicyStrategy` | Phân nhóm chính sách `PRIMARY_STUDENT` (khối 1-5) vs `SECONDARY_STUDENT` (khối 6-9) vs `TEACHER`, chặn mượn khi năm học đóng hoặc thẻ/tài khoản khóa (`BR-01`, `BR-02`), chặn mượn khi quá hạn không thu tiền phạt theo ngày, và tính bồi thường hỏng/mất sách. |
| 5 | `modules/academic/academic.service.spec.ts` | `AcademicService` (UC-03) | Kiểm tra ngày năm học, tự suy diễn `PRIMARY`/`SECONDARY` từ khối lớp 1-9, và import hàng loạt học sinh theo lớp bỏ qua email trùng trong transaction. |
| 6 | `modules/borrowing/borrowing.service.spec.ts` | `BorrowingService` (UC-08, UC-09, UC-12) | Chặn yêu cầu mượn khi học sinh có phiếu quá hạn, giữ chỗ bản sao khi thủ thư duyệt yêu cầu, và duyệt gia hạn 2 bước qua mock Repository Ports + UnitOfWork. |
| 7 | `modules/auth/auth.service.spec.ts` | `AuthService` (UC-01, BR-01) | Từ chối tài khoản `LOCKED` dù đúng mật khẩu, cộng dồn số lần sai vào CSDL, và trả context khối/cấp học khi học sinh đăng nhập thành công. |
| 8 | `modules/auth/guards/roles.guard.spec.ts` | `RolesGuard` & `@PermissionsRequired` (BR-09) | Kiểm thử tích hợp bằng Supertest chứng minh `STUDENT` bị chặn `403` khỏi API quản lý học vụ & giao sách, `LIBRARIAN` bị chặn khỏi API quản trị `ADMIN`. |

## 3. Phạm vi Route Frontend Next.js 15

- Công khai / Tài khoản: `/`, `/login`, `/forgot-password`, `/profile`, `/change-password`, `/notifications`
- Cổng Tự phục vụ Bạn đọc: `/portal`, `/portal/student` (giao diện thích ứng Tiểu học khối 1-5 và THCS khối 6-9), `/portal/teacher`, `/search`
- Nghiệp vụ Thủ thư (`LIBRARIAN`): `/dashboard`, `/catalog`, `/catalog/[id]`, `/inventory`, `/borrow-requests`, `/circulation`, `/reports`
- Quản trị Hệ thống (`ADMIN`): `/academic` (năm học, lớp, học sinh + bulk import, giáo viên), `/policies`, `/users` (tài khoản & ma trận RBAC), `/audit-log`
