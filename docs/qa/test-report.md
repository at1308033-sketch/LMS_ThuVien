# Báo Cáo Kiểm Thử Tự Động & Đảm Bảo Chất Lượng (QA Report) — LMS Thư Viện

Báo cáo tổng hợp kết quả kiểm thử tự động (Jest Unit Tests), kiểm tra biên dịch Production Build (NestJS 11 + Next.js 15), và ma trận kiểm thử chức năng đối chiếu trực tiếp với yêu cầu nghiệp vụ & các mẫu thiết kế OOAD.

---

## 1. Tóm Tắt Kết Quả Xác Minh (Verification Gate)

| Hạng mục kiểm tra | Lệnh thực thi | Kết quả | Chi tiết đo thực tế |
| --- | --- | :---: | --- |
| **Prisma Client & NestJS Build** | `cd backend; npm run build` | **PASS** | `prisma generate` + `nest build` thành công, 0 lỗi TypeScript |
| **Backend Unit Tests (Jest)** | `cd backend; npm test` | **PASS** | **9/9 test suites — 28/28 tests PASS** (~11.7s) |
| **Frontend Production Build** | `cd frontend; npm run build` | **PASS** | **28/28 App Router routes** biên dịch thành công, 0 lỗi ESLint/TypeScript |
| **Cấu trúc Agent & Tài liệu** | Kiểm tra link & JSON | **PASS** | Toàn bộ link Markdown, JSON config và quy tắc `docs-placement` hợp lệ |

---

## 2. Ánh Xạ Chi Tiết 9 Jest Test Suites → Đối Tượng & Mẫu Thiết Kế OOAD

| # | File Test Suite (`backend/src/`) | Mẫu OOAD / Use Case được xác minh | Các kịch bản kiểm thử đã pass |
| :---: | --- | --- | --- |
| 1 | `core/strategies/fine-calculation.strategy.spec.ts` | **Strategy + Factory Pattern** (`FineStrategyFactory`) | Tính phạt Sinh viên (5.000đ/ngày), Giảng viên (3.000đ/ngày, miễn 2 ngày ân hạn), Độc giả tự do (8.000đ/ngày), cộng phụ phí hư hỏng 50.000đ/cuốn, trường hợp 0 ngày trễ. |
| 2 | `core/strategies/borrowing-policy.strategy.spec.ts` | **Strategy + Factory Pattern** (`BorrowingPolicyFactory`) | Xác minh hạn mức đồng thời & thời hạn mặc định: Sinh viên (5 cuốn / 14 ngày), Giảng viên (10 cuốn / 30 ngày), Độc giả tự do (3 cuốn / 7 ngày). |
| 3 | `core/states/book.state.spec.ts` | **State + Factory Pattern** (`BookStateFactory`) | `AVAILABLE` cho mượn/đặt trước; `BORROWED` chặn mượn mới nhưng cho đặt trước; `MAINTENANCE` chặn cả mượn lẫn đặt trước. |
| 4 | `core/states/loan.state.spec.ts` | **State + Factory Pattern** (`LoanStateFactory`) | `BORROWED` cho gia hạn tối đa 2 lần; `OVERDUE` chỉ gia hạn tối đa 1 lần; `RETURNED` chặn mọi hành vi gia hạn hoặc trả lại. |
| 5 | `core/factories/domain-id.factory.spec.ts` | **Factory Pattern** (`DomainIdFactory`) | Sinh mã nghiệp vụ đúng tiền tố (`BK-`, `RD-`, `LN-`, `FN-`, `RS-`, `NT-`, `AL-`, `SUP-`) và định dạng thẻ thư viện `LIB-YYYY-XXX`. |
| 6 | `modules/auth/auth.service.spec.ts` | **UC-01 & UC-02** (Brute-force, OTP, Đăng ký Sinh viên) | Khóa 15 phút (`429`) sau 5 lần sai mật khẩu; chặn đăng nhập khi `isActive = false` (`403`); đăng ký sinh viên nguyên tử (`$transaction` tạo `Reader` + `User` + JWT + emit Observer); chặn trùng email (`409`); sinh OTP 6 số & đặt lại mật khẩu thành công. |
| 7 | `modules/users/users.service.spec.ts` | **UC-03** (RBAC & Quản lý Người dùng thống nhất) | Chặn Admin tự xóa chính mình; chặn xóa Admin cuối cùng; chặn hạ quyền Admin cuối cùng; chặn tự khóa chính mình & xác minh đồng bộ khóa `User.isActive = false` ↔ `Reader.status = LOCKED`. |
| 8 | `modules/books/books.service.spec.ts` | **Repository Pattern (DIP) + Observer** | Kiểm thử `BooksService` qua mock `BOOK_REPOSITORY` không phụ thuộc Prisma thật và xác minh phát sự kiện `domain.audit.recorded`. |
| 9 | `modules/fines/fines.service.spec.ts` | **UC-10** (Toàn vẹn đối soát tài chính) | Chặn xóa khoản phạt đã thu tiền (`PAID`), chỉ cho miễn/xóa khoản phạt `UNPAID`. |

---

## 3. Kiểm Thử Biên Dịch Frontend (Next.js 15 App Router — 28 Routes)

Tất cả 28 routes (bao gồm trang mới `/register`, `/users` nâng cấp và `/portal` Cổng Sinh Viên) biên dịch thành công với shared First Load JS chỉ **103 kB**:
- **Công khai**: `/`, `/login`, `/register`, `/forgot-password`
- **Cổng Sinh Viên & Độc Giả**: `/portal`
- **Quản trị & Thủ thư**: `/dashboard`, `/search`, `/catalog`, `/catalog/[code]`, `/catalog/[code]/reserve`, `/loans`, `/loans/create`, `/loans/return`, `/loans/renew`, `/loans/[id]`, `/reservations`, `/readers`, `/readers/[id]`, `/fines`, `/suppliers`, `/suppliers/[id]`, `/notifications`, `/reports`, `/reports/charts`, `/audit-log`, `/profile`, `/change-password`
- **Quản trị viên (`ADMIN` only)**: `/users`, `/system`

---

## 4. Ma Trận Kiểm Thử Chấp Nhận (UAT / Manual Checklist)

| Mã kiểm thử | Luồng nghiệp vụ kiểm chứng | Kỳ vọng hệ thống | Trạng thái |
| --- | --- | --- | :---: |
| **UAT-01** | Sinh viên đăng ký mới tại `/register` với MSSV + Khoa | Tạo thẻ `LIB-2026-XXX`, đăng nhập thẳng `/portal`, hiển thị MSSV/Khoa và hạn mức 5 cuốn/14 ngày | Đạt |
| **UAT-02** | Admin mở `/users`, lọc tab `Sinh viên`, bấm Khóa tài khoản | `User.isActive` chuyển `false` và thẻ `Reader` chuyển `LOCKED`, sinh viên bị chặn đăng nhập (`403`) | Đạt |
| **UAT-03** | Thủ thư lập phiếu mượn 2 cuốn → trả từng cuốn riêng lẻ | Cuốn trả về `AVAILABLE`, phiếu giữ nguyên `BORROWED` đến khi trả cuốn cuối, tự tính phạt Strategy | Đạt |
| **UAT-04** | Độc giả đặt trước sách đang mượn → Thủ thư bấm Chuyển thành phiếu mượn | Phiếu đặt trước chuyển `FULFILLED`, sách chuyển `BORROWED`, tạo `Loan` mới trong 1 transaction | Đạt |
| **UAT-05** | Admin xuất Backup JSON tại `/system` | File JSON chứa đủ 9 bảng nghiệp vụ, tuyệt đối không chứa `passwordHash` | Đạt |
