# ADR 0004: Tái cấu trúc miền nghiệp vụ sang thư viện trường THPT (Khối 10-12)

Trạng thái: Đã phê duyệt (THPT)  
Ngày: 2026-12-20  
Phạm vi: `backend/`, `frontend/`, lược đồ NeonDB và Domain Core

## 1. Bối cảnh

Hệ thống trước đây xây dựng cho thư viện đại học với 10 bảng Prisma (`UserRole: ADMIN | LIBRARIAN`, `ReaderType: STUDENT | LECTURER | PUBLIC`, bảng `Book` gộp đầu sách với bản sao vật lý, `Fine`, `Supplier`). Để phục vụ đồ án quản lý thư viện Trường Trung học Phổ thông (THPT), nghiệp vụ cần phản ánh 4 tác nhân (`Administrator`, `Librarian`, `Teacher`, `Student` Khối 10-12), tổ chức học vụ theo lớp/niên khóa, tách `Book` khỏi `BookCopy`, tách 3 vòng đời lưu thông và đưa luật nghiệp vụ vào tầng Domain thuần TypeScript.

## 2. Các quyết định đã thống nhất

1. Giữ nguyên cấu trúc `backend/` và `frontend/`: tiếp tục phát triển trực tiếp trong `backend/` (NestJS 11 + Prisma 6) và `frontend/` (Next.js 15 App Router) để giữ nguyên 2 dự án Vercel `sin1` ([backend/vercel.json](../../backend/vercel.json), [frontend/vercel.json](../../frontend/vercel.json)) và quy chuẩn [folder-structure.md](../../.agents/rules/folder-structure.md).
2. Di trú CSDL sang mô hình 22 bảng, 10 enum THPT: đổi tên 10 bảng cũ sang tiền tố `_legacy_*` trong một transaction (`neon_school_lms_migration.sql`), tạo 22 bảng chuẩn 3NF kèm Partial Unique Index chống mượn trùng bản sao, và cung cấp script nâng cấp [neon_thpt_migration.sql](../../backend/prisma/neon_thpt_migration.sql) hợp nhất nhóm chính sách học sinh về `STUDENT` với `grade_level` từ 10 đến 12.
3. Chính sách quá hạn, sách hỏng và mất sách theo quy định trường THPT:
   - Quá hạn (`Overdue`): không tính phạt tiền theo ngày. Hệ thống chuyển trạng thái sang `OVERDUE`, gửi thông báo nhắc hạn và tạm khóa quyền mượn hoặc đặt mượn mới cho đến khi bạn đọc hoàn trả sách.
   - Hư hỏng hoặc mất (`Damaged` / `Lost`): chuyển `BookCopy` sang `DAMAGED` hoặc `LOST`, ghi biên bản trên `BorrowItem` và tính mức bồi thường dự kiến qua `IViolationPolicyStrategy` dựa vào `LibraryPolicy.damageCompensationRate` và `BookCopy.unitPrice`.
4. Gia hạn sách (`UC-12`) gồm 2 bước có thủ thư duyệt: `Teacher` hoặc `Student` gửi yêu cầu gia hạn (`RenewalRequestStatus = PENDING`), sau đó `Librarian` kiểm tra `BR-06` và `BR-08` để duyệt (`APPROVED`, cập nhật `dueDate` và `renewCount`) hoặc từ chối (`REJECTED`).
5. Quản trị tài khoản nội bộ và bỏ module `Supplier`: không mở đăng ký công khai (`public signup`); tài khoản `Student` và `Teacher` do `Administrator` tạo hoặc import hàng loạt theo lớp/năm học. Thông tin nguồn nhập sách được lưu trực tiếp trong `acquisitionSource` và `acquiredAt` trên `BookCopy`.
6. Thu gọn phạm vi hệ thống về THPT (Khối 10-12): bỏ bậc Tiểu học (Khối 1-5) và THCS (Khối 6-9), xóa enum `EducationLevel` khỏi schema và code, dùng thống nhất một nhóm `PolicyTargetGroup = STUDENT` bên cạnh `TEACHER`.

## 3. Hệ quả

- Quy tắc miền và máy trạng thái nằm trong `backend/src/core/domain/` bằng TypeScript thuần, không import `@nestjs/*` hay `@prisma/client`.
- Các module cũ (`books`, `readers`, `loans`, `fines`, `reservations`, `suppliers`, `portal`) được tổ chức lại thành 10 module (`auth`, `users-rbac`, `academic`, `catalog`, `inventory`, `borrowing`, `policy`, `notifications`, `reports`, `audit`).
- Giao diện `frontend/` phân tách luồng sử dụng cho 4 vai trò THPT (`Administrator`, `Librarian`, `Teacher`, `Student` Khối 10-12).
