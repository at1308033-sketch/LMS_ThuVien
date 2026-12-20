# ADR 0004: Tái cấu trúc Miền Nghiệp vụ sang Thư viện Trường Tiểu học & THCS

- **Trạng thái**: Đã phê duyệt (Approved)
- **Ngày**: 2026-12-20
- **Phạm vi**: Kiến trúc tổng thể `backend/` + `frontend/`, Lược đồ NeonDB, Pure OOP Domain Core

## 1. Bối cảnh

Hệ thống hiện có được xây dựng cho ngữ cảnh thư viện đại học/công cộng với 10 bảng Prisma (`UserRole: ADMIN | LIBRARIAN`, `ReaderType: STUDENT | LECTURER | PUBLIC`, bảng `Book` gộp đầu sách với bản sao vật lý, `Fine`, `Supplier`). Để đáp ứng đồ án **Hệ thống Quản lý Thư viện Trường Tiểu học & Trung học cơ sở**, toàn bộ nghiệp vụ cần phản ánh đúng 4 tác nhân (`Administrator`, `Librarian`, `Teacher`, `Student` khối 1-9), tổ chức học vụ, tách biệt `Book` và `BookCopy`, tách 3 vòng đời lưu thông và chuẩn hóa tầng Domain thuần TypeScript.

## 2. Các Quyết định Đã Thống nhất

1. **Giữ nguyên cấu trúc `backend/` và `frontend/`**:
   Tiến hóa trực tiếp trong `backend/` (NestJS 11 + Prisma 6) và `frontend/` (Next.js 15 App Router) để bảo toàn 2 dự án deploy Vercel `sin1` ([backend/vercel.json](../../backend/vercel.json), [frontend/vercel.json](../../frontend/vercel.json)) và quy chuẩn [folder-structure.md](../../.agents/rules/folder-structure.md), thay vì di chuyển sang `apps/api` + `apps/web`.
2. **Bảo toàn và di trú dữ liệu cũ sang mô hình 22 bảng**:
   Sử dụng chiến lược di trú an toàn: đổi tên 10 bảng cũ sang tiền tố `_legacy_*` trong một transaction, tạo mới 22 bảng chuẩn 3NF + Partial Unique Index chống mượn trùng bản sao, sau đó chạy script backfill ánh xạ toàn bộ người dùng, sách/tác giả/thể loại, bạn đọc (`STUDENT`, `LECTURER`), giao dịch mượn trả, đặt chỗ, thông báo và nhật ký kiểm toán.
3. **Chính sách quá hạn, sách hỏng và mất sách phù hợp Tiểu học & THCS**:
   - **Quá hạn (`Overdue`)**: Không thu tiền phạt tiền mặt theo ngày đối với học sinh Tiểu học/THCS. Hệ thống chuyển trạng thái `OVERDUE`, phát thông báo nhắc hạn tự động và tạm khóa quyền mượn/gửi yêu cầu mới cho tới khi hoàn trả sách quá hạn.
   - **Hư hỏng / Mất (`Damaged` / `Lost`)**: Chuyển `BookCopy` sang `DAMAGED` hoặc `LOST`, ghi nhận biên bản vi phạm trên `BorrowItem` và tính mức bồi thường dự kiến qua `IViolationPolicyStrategy` dựa trên cấu hình `LibraryPolicy.damageCompensationRate` và `BookCopy.unitPrice` (hoặc ghi nhận đền sách tương đương).
4. **Quy trình gia hạn sách (`UC-12`) gồm 2 bước có Thủ thư duyệt**:
   `Teacher` hoặc `Student` gửi đề nghị gia hạn (`RenewalRequestStatus = PENDING`), sau đó `Librarian` xem xét điều kiện (`BR-06`, `BR-08`) để duyệt (`APPROVED`, cập nhật `dueDate` và `renewCount`) hoặc từ chối (`REJECTED`).
5. **Quản trị tài khoản nội bộ & Tinh giản `Supplier`**:
   - Không mở chức năng tự đăng ký công khai (`public signup`). Tài khoản `Student` (theo `SchoolClass` và `AcademicYear`) và `Teacher` do `Administrator` tạo trực tiếp hoặc import hàng loạt theo danh sách lớp.
   - Loại bỏ module `Supplier` độc lập để tránh phình code; thông tin nguồn nhập sách được lưu trực tiếp qua `acquisitionSource` và `acquiredAt` trên `BookCopy` (và dữ liệu `suppliers.name` cũ được chuyển sang trường này khi di trú).

## 3. Hệ quả

- Toàn bộ quy tắc miền và máy trạng thái đặt trong `backend/src/core/domain/` thuần TypeScript (không import `@nestjs/*` hay `@prisma/client`).
- Các module `books`, `readers`, `loans`, `fines`, `reservations`, `suppliers`, `portal` được hợp nhất và tái cấu trúc thành 10 bounded modules sạch hơn (`auth`, `users-rbac`, `academic`, `catalog`, `inventory`, `borrowing`, `policy`, `notifications`, `reports`, `audit`).
- Frontend tách trải nghiệm rõ ràng cho 4 vai trò và tự động điều chỉnh giao diện học sinh theo cấp học (`PRIMARY` khối 1-5 vs `SECONDARY` khối 6-9).
