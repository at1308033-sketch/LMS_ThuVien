# Báo cáo kiểm thử tự động và QA - LMS Thư Viện

Tổng hợp kết quả chạy Jest Unit Tests, kết quả biên dịch Next.js 15 và NestJS 11, cùng danh sách kiểm thử chấp nhận theo các mẫu OOAD.

## 1. Kết quả kiểm tra tự động

| Hạng mục | Lệnh chạy | Kết quả | Chi tiết đo được |
| --- | --- | :---: | --- |
| Prisma Client và NestJS Build | `cd backend; npm run build` | PASS | `prisma generate` và `nest build` không báo lỗi TypeScript |
| Backend Unit Tests (Jest) | `cd backend; npm test` | PASS | 9/9 test suites, 24/24 tests pass |
| Frontend Production Build | `cd frontend; npm run build` | PASS | 27/27 App Router routes biên dịch sạch, không lỗi ESLint/TypeScript |
| Liên kết tài liệu và ảnh | Kiểm tra file trong repo | PASS | 12/12 ảnh PNG tại `docs/images/` và toàn bộ liên kết Markdown hợp lệ |

## 2. Ánh xạ 9 Jest Test Suites với mẫu OOAD và Use Case

| # | File test (`backend/src/`) | Đối tượng kiểm chứng | Các kịch bản đã kiểm tra |
| :-: | --- | --- | --- |
| 1 | `core/strategies/fine-calculation.strategy.spec.ts` | `FineStrategyFactory` (Strategy + Factory) | Tính phạt Sinh viên (5.000đ/ngày), Giảng viên (3.000đ/ngày, miễn 2 ngày ân hạn), Độc giả tự do (8.000đ/ngày), phụ phí hư hỏng 50.000đ/cuốn, trường hợp trả đúng hạn. |
| 2 | `core/strategies/borrowing-policy.strategy.spec.ts` | `BorrowingPolicyFactory` (Strategy + Factory) | Kiểm tra hạn mức đồng thời và số ngày mượn mặc định: Sinh viên (5 cuốn / 14 ngày), Giảng viên (10 cuốn / 30 ngày), Độc giả tự do (3 cuốn / 7 ngày). |
| 3 | `core/states/book.state.spec.ts` | `BookStateFactory` (State + Factory) | `AVAILABLE` cho phép mượn và đặt trước; `BORROWED` chặn mượn mới nhưng cho đặt trước; `MAINTENANCE` chặn cả mượn lẫn đặt trước. |
| 4 | `core/states/loan.state.spec.ts` | `LoanStateFactory` (State + Factory) | `BORROWED` cho gia hạn tối đa 2 lần; `OVERDUE` chỉ gia hạn tối đa 1 lần; `RETURNED` chặn mọi thao tác gia hạn hoặc trả lại. |
| 5 | `core/factories/domain-id.factory.spec.ts` | `DomainIdFactory` (Factory) | Sinh mã đúng tiền tố (`BK-`, `RD-`, `LN-`, `FN-`, `RS-`, `NT-`, `AL-`, `SUP-`) và mã thẻ `LIB-YYYY-XXX`. |
| 6 | `modules/auth/auth.service.spec.ts` | `AuthService` (UC-01) | Khóa tạm 15 phút (`429`) sau 5 lần đăng nhập sai liên tiếp; tạo OTP 6 số và đặt lại mật khẩu. |
| 7 | `modules/users/users.service.spec.ts` | `UsersService` (UC-02) | Chặn Admin tự xóa tài khoản mình; chặn xóa Admin cuối cùng; chặn hạ quyền Admin cuối cùng xuống Thủ thư. |
| 8 | `modules/books/books.service.spec.ts` | `BooksService` (Repository DIP + Observer) | Chạy với mock `BOOK_REPOSITORY` không cần DB thật và kiểm tra phát sự kiện `domain.audit.recorded`. |
| 9 | `modules/fines/fines.service.spec.ts` | `FinesService` (UC-10) | Chặn xóa khoản phạt đã thu (`PAID`), chỉ cho xóa/miễn khoản phạt `UNPAID`. |

## 3. Phạm vi route Next.js 15 (27 routes)

Tất cả 27 routes biên dịch với First Load JS dùng chung ở mức `103 kB`:
- Công khai: `/`, `/login`, `/forgot-password`
- Cổng độc giả (`READER`): `/portal`
- Quản trị và thủ thư (`ADMIN`, `LIBRARIAN`): `/dashboard`, `/search`, `/catalog`, `/catalog/[code]`, `/catalog/[code]/reserve`, `/loans`, `/loans/create`, `/loans/return`, `/loans/renew`, `/loans/[id]`, `/reservations`, `/readers`, `/readers/[id]`, `/fines`, `/suppliers`, `/suppliers/[id]`, `/notifications`, `/reports`, `/reports/charts`, `/audit-log`, `/profile`, `/change-password`
- Chỉ Quản trị viên (`ADMIN`): `/users`, `/system`

## 4. Danh mục kiểm thử chấp nhận (UAT)

| Mã kiểm thử | Luồng nghiệp vụ | Kết quả kỳ vọng | Trạng thái |
| --- | --- | --- | :---: |
| UAT-01 | Đăng nhập sai 5 lần liên tiếp tại `/login` | Trả về `429 Too Many Requests`, khóa đăng nhập 15 phút | Đạt |
| UAT-02 | Độc giả đăng nhập `/portal` bằng `bac@gmail.com` / `LIB-2026-346` | Hiện hạn mức 5 cuốn/14 ngày, danh sách gợi ý sách, đặt trước và tự gia hạn | Đạt |
| UAT-03 | Thủ thư lập phiếu mượn 2 cuốn rồi trả lẻ 1 cuốn | Cuốn đã trả chuyển về `AVAILABLE`, phiếu giữ `BORROWED` đến khi trả cuốn cuối, tính phạt đúng bậc | Đạt |
| UAT-04 | Độc giả đặt trước sách đang mượn, thủ thư bấm chuyển thành phiếu mượn | Đặt trước chuyển `FULFILLED`, sách chuyển `BORROWED`, tạo `Loan` mới trong 1 transaction | Đạt |
| UAT-05 | Admin xuất Backup JSON tại `/system` | File JSON chứa 9 bảng nghiệp vụ và không kèm `passwordHash` | Đạt |
