# Báo Cáo Kiểm Thử Tự Động & Đảm Bảo Chất Lượng (QA Report) — LMS Thư Viện

Báo cáo tổng hợp kết quả kiểm thử tự động (Jest Unit Tests), kiểm tra biên dịch Production Build (NestJS 11 + Next.js 15), và ma trận kiểm thử chức năng đối chiếu trực tiếp với các mẫu thiết kế OOAD và yêu cầu đồ án.

---

## 1. Tóm Tắt Kết Quả Xác Minh (Verification Gate)

| Hạng mục kiểm tra | Lệnh thực thi | Kết quả | Chi tiết đo thực tế |
| --- | --- | :---: | --- |
| **Prisma Client & NestJS Build** | `cd backend; npm run build` | **PASS** | `prisma generate` + `nest build` thành công, 0 lỗi TypeScript |
| **Backend Unit Tests (Jest)** | `cd backend; npm test` | **PASS** | **9/9 test suites — 24/24 tests PASS** (~11.4s) |
| **Frontend Production Build** | `cd frontend; npm run build` | **PASS** | **27/27 App Router routes** biên dịch thành công, 0 lỗi ESLint/TypeScript |
| **Tài liệu & Ảnh giao diện** | Kiểm tra link & ảnh | **PASS** | 12/12 ảnh PNG chụp trực tiếp từ bản build + toàn bộ liên kết Markdown hợp lệ |

---

## 2. Ánh Xạ Chi Tiết 9 Jest Test Suites → Đối Tượng & Mẫu Thiết Kế OOAD

| # | File Test Suite (`backend/src/`) | Mẫu OOAD / Use Case được xác minh | Các kịch bản kiểm thử đã pass |
| :-: | --- | --- | --- |
| 1 | `core/strategies/fine-calculation.strategy.spec.ts` | **Strategy + Factory Pattern** (`FineStrategyFactory`) | Tính phạt Sinh viên (5.000đ/ngày), Giảng viên (3.000đ/ngày, miễn 2 ngày ân hạn), Độc giả tự do (8.000đ/ngày), cộng phụ phí hư hỏng 50.000đ/cuốn, trường hợp 0 ngày trễ. |
| 2 | `core/strategies/borrowing-policy.strategy.spec.ts` | **Strategy + Factory Pattern** (`BorrowingPolicyFactory`) | Xác minh hạn mức đồng thời & thời hạn mặc định: Sinh viên (5 cuốn / 14 ngày), Giảng viên (10 cuốn / 30 ngày), Độc giả tự do (3 cuốn / 7 ngày). |
| 3 | `core/states/book.state.spec.ts` | **State + Factory Pattern** (`BookStateFactory`) | `AVAILABLE` cho mượn/đặt trước; `BORROWED` chặn mượn mới nhưng cho đặt trước; `MAINTENANCE` chặn cả mượn lẫn đặt trước. |
| 4 | `core/states/loan.state.spec.ts` | **State + Factory Pattern** (`LoanStateFactory`) | `BORROWED` cho gia hạn tối đa 2 lần; `OVERDUE` chỉ gia hạn tối đa 1 lần; `RETURNED` chặn mọi hành vi gia hạn hoặc trả lại. |
| 5 | `core/factories/domain-id.factory.spec.ts` | **Factory Pattern** (`DomainIdFactory`) | Sinh mã nghiệp vụ đúng tiền tố (`BK-`, `RD-`, `LN-`, `FN-`, `RS-`, `NT-`, `AL-`, `SUP-`) và định dạng thẻ thư viện `LIB-YYYY-XXX`. |
| 6 | `modules/auth/auth.service.spec.ts` | **UC-01** (Chống Brute-force & Quên mật khẩu OTP) | Khóa tạm 15 phút (`429`) sau 5 lần đăng nhập sai liên tiếp; sinh OTP 6 số và đặt lại mật khẩu thành công. |
| 7 | `modules/users/users.service.spec.ts` | **UC-02** (An toàn phân quyền RBAC) | Chặn Admin tự xóa chính mình; chặn xóa tài khoản Admin cuối cùng; chặn hạ quyền Admin cuối cùng xuống Thủ thư. |
| 8 | `modules/books/books.service.spec.ts` | **Repository Pattern (DIP) + Observer** | Kiểm thử `BooksService` qua mock `BOOK_REPOSITORY` không phụ thuộc Prisma thật và xác minh phát sự kiện `domain.audit.recorded`. |
| 9 | `modules/fines/fines.service.spec.ts` | **UC-10** (Toàn vẹn đối soát tài chính) | Chặn xóa khoản phạt đã thu tiền (`PAID`), chỉ cho phép miễn/xóa khoản phạt `UNPAID`. |

---

## 3. Kiểm Thử Biên Dịch Frontend (Next.js 15 App Router — 27 Routes)

Tất cả 27 routes biên dịch sạch với shared First Load JS chỉ **103 kB**:
- **Công khai**: `/`, `/login`, `/forgot-password`
- **Cổng Độc Giả (`READER`)**: `/portal`
- **Quản trị & Thủ thư (`ADMIN` / `LIBRARIAN`)**: `/dashboard`, `/search`, `/catalog`, `/catalog/[code]`, `/catalog/[code]/reserve`, `/loans`, `/loans/create`, `/loans/return`, `/loans/renew`, `/loans/[id]`, `/reservations`, `/readers`, `/readers/[id]`, `/fines`, `/suppliers`, `/suppliers/[id]`, `/notifications`, `/reports`, `/reports/charts`, `/audit-log`, `/profile`, `/change-password`
- **Quản trị viên (`ADMIN` only)**: `/users`, `/system`

---

## 4. Ma Trận Kiểm Thử Chấp Nhận (UAT Checklist)

| Mã kiểm thử | Luồng nghiệp vụ kiểm chứng | Kỳ vọng hệ thống | Trạng thái |
| --- | --- | --- | :---: |
| **UAT-01** | Đăng nhập sai 5 lần liên tiếp tại `/login` | Trả về `429 Too Many Requests`, khóa đăng nhập 15 phút | Đạt |
| **UAT-02** | Độc giả đăng nhập `/portal` bằng Email + Số thẻ `LIB-2026-346` | Hiển thị hạn mức 5 cuốn/14 ngày, gợi ý tài liệu cá nhân hóa, đặt trước & tự gia hạn | Đạt |
| **UAT-03** | Thủ thư lập phiếu mượn 2 cuốn → trả từng cuốn riêng lẻ | Cuốn trả về `AVAILABLE`, phiếu giữ nguyên `BORROWED` đến khi trả cuốn cuối, tự tính phạt Strategy | Đạt |
| **UAT-04** | Độc giả đặt trước sách đang mượn → Thủ thư bấm Chuyển thành phiếu mượn | Phiếu đặt trước chuyển `FULFILLED`, sách chuyển `BORROWED`, tạo `Loan` mới trong `$transaction` | Đạt |
| **UAT-05** | Admin xuất Backup JSON tại `/system` | File JSON chứa đủ 9 bảng nghiệp vụ, tuyệt đối không chứa `passwordHash` | Đạt |
