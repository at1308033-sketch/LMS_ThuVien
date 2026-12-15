# Đặc Tả REST API & Ma Trận Phân Quyền — LMS Thư Viện

Tài liệu liệt kê đầy đủ toàn bộ REST API endpoints của Backend (`NestJS 11`, tiền tố toàn cục `/api`), đối chiếu trực tiếp từ 13 Controllers trong `backend/src/modules/`. Giao diện tương tác trực tiếp **Swagger OpenAPI** được phục vụ tại `/api/docs`.

---

## 1. Quy Ước Chung & Chuẩn Lỗi

- **Base URL**: `http://localhost:4000/api` (local) hoặc `https://<backend-domain>.vercel.app/api` (Vercel `sin1`).
- **Xác thực**: Header `Authorization: Bearer <accessToken>` (Stateless JWT).
- **Kiểm tra dữ liệu đầu vào**: Global `ValidationPipe` (`whitelist: true`, `transform: true`) với `class-validator`.
- **Xử lý lỗi cơ sở dữ liệu (`PrismaExceptionFilter`)**:

| Mã Prisma / NestJS | HTTP Status | Ý nghĩa trả về cho Client |
| --- | :---: | --- |
| `ValidationPipe` lỗi DTO | `400 Bad Request` | Danh sách thông báo lỗi tiếng Việt theo trường dữ liệu |
| Thiếu/hết hạn JWT hoặc sai thông tin đăng nhập | `401 Unauthorized` | Yêu cầu đăng nhập lại |
| Sai vai trò RBAC hoặc thẻ độc giả `LOCKED` | `403 Forbidden` | Không đủ quyền truy cập hoặc thẻ đang bị khóa |
| `P2025` / `NotFoundException` | `404 Not Found` | Không tìm thấy bản ghi tương ứng |
| `P2002` / `ConflictException` | `409 Conflict` | Trùng dữ liệu duy nhất (Email, Số thẻ, Mã sách) |
| `P2003` (Foreign Key Constraint) | `400 Bad Request` | Không thể xóa do đang có dữ liệu liên kết |
| Quá 5 lần đăng nhập sai | `429 Too Many Requests` | Tạm khóa đăng nhập 15 phút (chống brute-force) |

---

## 2. Danh Mục REST API Theo 13 Module

### 2.1. Xác thực & Hồ sơ (`AuthModule` — `/api/auth`)

| Method | Endpoint | Quyền yêu cầu | Mô tả nghiệp vụ |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | Công khai | Đăng nhập nhân sự (`ADMIN`, `LIBRARIAN`) bằng Email + Mật khẩu; khóa 15p sau 5 lần sai (`429`). |
| `POST` | `/api/auth/reader-login` | Công khai | Đăng nhập Cổng Độc Giả (`READER`) bằng Email + Số thẻ thư viện `LIB-YYYY-XXX` (chặn thẻ `LOCKED`). |
| `POST` | `/api/auth/forgot-password` | Công khai | Tạo mã OTP 6 số + `challengeToken` (hiệu lực 10 phút) gửi qua `EmailNotificationStrategy`. |
| `POST` | `/api/auth/reset-password` | Công khai | Xác thực OTP + `challengeToken` và đặt lại mật khẩu mới. |
| `GET` | `/api/auth/me` | JWT (Mọi vai trò) | Lấy thông tin người dùng/độc giả hiện tại. |
| `POST` | `/api/auth/logout` | JWT (Mọi vai trò) | Ghi Audit Log đăng xuất. |
| `POST` | `/api/auth/change-password` | JWT (`ADMIN`, `LIBRARIAN`) | Đổi mật khẩu tài khoản nhân sự. |
| `PUT` | `/api/auth/profile` | JWT (`ADMIN`, `LIBRARIAN`) | Cập nhật tên hiển thị hồ sơ nhân sự. |

### 2.2. Quản lý Nhân sự & RBAC (`UsersModule` — `/api/users`)

| Method | Endpoint | Quyền yêu cầu | Mô tả nghiệp vụ |
| --- | --- | --- | --- |
| `GET` | `/api/users` | `ADMIN` | Danh sách tài khoản nhân sự (`ADMIN`, `LIBRARIAN`) kèm số phiếu mượn đã lập. |
| `POST` | `/api/users` | `ADMIN` | Tạo tài khoản nhân sự mới. |
| `PUT` | `/api/users/:id` | `ADMIN` | Cập nhật tên, vai trò hoặc đặt lại mật khẩu (chặn hạ quyền Admin cuối cùng). |
| `DELETE` | `/api/users/:id` | `ADMIN` | Xóa tài khoản nhân sự (chặn tự xóa & xóa Admin cuối cùng). |

### 2.3. Danh mục Sách (`BooksModule` — `/api/books`)

| Method | Endpoint | Quyền yêu cầu | Mô tả nghiệp vụ |
| --- | --- | --- | --- |
| `GET` | `/api/books` | JWT (Mọi vai trò) | Tra cứu danh mục sách, lọc theo `?q`, `?category`, `?status`, kèm ngày dự kiến trả. |
| `GET` | `/api/books/:code/related` | JWT (Mọi vai trò) | Gợi ý tài liệu liên quan cùng thể loại / tác giả. |
| `GET` | `/api/books/:code` | JWT (Mọi vai trò) | Chi tiết sách kèm lịch sử mượn trả và hàng chờ đặt trước. |
| `POST` | `/api/books` | `ADMIN`, `LIBRARIAN` | Thêm đầu sách mới (qua `BOOK_REPOSITORY` + `DomainIdFactory`). |
| `PUT` | `/api/books/:code` | `ADMIN`, `LIBRARIAN` | Cập nhật thông tin sách, ảnh bìa hoặc trạng thái bảo trì. |
| `DELETE` | `/api/books/:code` | `ADMIN`, `LIBRARIAN` | Xóa sách (chặn xóa sách đang mượn hoặc đã có lịch sử). |

### 2.4. Độc giả & Thẻ thư viện (`ReadersModule` — `/api/readers`)

| Method | Endpoint | Quyền yêu cầu | Mô tả nghiệp vụ |
| --- | --- | --- | --- |
| `GET` | `/api/readers` | `ADMIN`, `LIBRARIAN` | Danh sách độc giả (`Sinh viên`, `Giảng viên`, `Độc giả tự do`) kèm hạn mức (`BorrowingPolicyFactory`) và tổng nợ phạt. |
| `GET` | `/api/readers/:id` | `ADMIN`, `LIBRARIAN` | Chi tiết hồ sơ độc giả, lịch sử mượn trả và khoản phạt. |
| `POST` | `/api/readers` | `ADMIN`, `LIBRARIAN` | Tạo mới độc giả & tự cấp thẻ `LIB-YYYY-XXX`. |
| `PUT` | `/api/readers/:id` | `ADMIN`, `LIBRARIAN` | Cập nhật thông tin, nhóm độc giả hoặc khóa/mở khóa thẻ. |
| `DELETE` | `/api/readers/:id` | `ADMIN`, `LIBRARIAN` | Xóa độc giả chưa có lịch sử lưu thông. |

### 2.5. Lưu thông Mượn / Trả / Gia hạn (`LoansModule` — `/api/loans`)

| Method | Endpoint | Quyền yêu cầu | Mô tả nghiệp vụ |
| --- | --- | --- | --- |
| `GET` | `/api/loans` | `ADMIN`, `LIBRARIAN` | Danh sách phiếu mượn kèm số ngày quá hạn và chi tiết từng cuốn. |
| `GET` | `/api/loans/:id` | `ADMIN`, `LIBRARIAN` | Chi tiết phiếu mượn (hỗ trợ in biên lai `@media print`). |
| `GET` | `/api/loans/:id/fine-preview` | `ADMIN`, `LIBRARIAN` | Xem trước tiền phạt theo `FineStrategyFactory` trước khi xác nhận trả. |
| `POST` | `/api/loans` | `ADMIN`, `LIBRARIAN` | Lập phiếu mượn mới (kiểm tra thẻ, nợ phạt, hạn mức Strategy, State sách trong `$transaction`). |
| `PUT` | `/api/loans/:id` | `ADMIN`, `LIBRARIAN` | Gia hạn phiếu (`LoanStateFactory`) hoặc trả toàn bộ phiếu + tự động tính phạt. |
| `POST` | `/api/loans/:id/return-items` | `ADMIN`, `LIBRARIAN` | **Trả từng cuốn riêng lẻ** trong phiếu nhiều sách + tính phạt tương ứng. |
| `DELETE` | `/api/loans/:id` | `ADMIN`, `LIBRARIAN` | Hủy phiếu mượn trong vòng 10 phút kể từ lúc tạo. |

### 2.6. Tiền phạt (`FinesModule` — `/api/fines`)

| Method | Endpoint | Quyền yêu cầu | Mô tả nghiệp vụ |
| --- | --- | --- | --- |
| `GET` | `/api/fines` | `ADMIN`, `LIBRARIAN` | Danh sách toàn bộ khoản phạt. |
| `POST` | `/api/fines/calculate` | `ADMIN`, `LIBRARIAN` | Bộ tính thử tiền phạt theo `FineStrategyFactory`. |
| `POST` | `/api/fines` | `ADMIN`, `LIBRARIAN` | Tạo khoản phạt thủ công. |
| `PATCH` | `/api/fines/:id/paid` | `ADMIN`, `LIBRARIAN` | Xác nhận đã thu tiền phạt (`PAID`). |
| `DELETE` | `/api/fines/:id` | `ADMIN`, `LIBRARIAN` | Miễn/xóa khoản phạt chưa thu (chặn xóa phạt đã `PAID`). |

### 2.7. Đặt trước (`ReservationsModule` — `/api/reservations`)

| Method | Endpoint | Quyền yêu cầu | Mô tả nghiệp vụ |
| --- | --- | --- | --- |
| `GET` | `/api/reservations` | `ADMIN`, `LIBRARIAN` | Danh sách hàng chờ đặt trước tập trung. |
| `POST` | `/api/reservations` | `ADMIN`, `LIBRARIAN` | Tạo phiếu đặt trước (kiểm tra `BookStateFactory.assertCanReserve`). |
| `PATCH` | `/api/reservations/:id/status` | `ADMIN`, `LIBRARIAN` | Cập nhật trạng thái (`NOTIFIED`, `CANCELLED`...), gửi thông báo đa kênh. |
| `POST` | `/api/reservations/:id/fulfill` | `ADMIN`, `LIBRARIAN` | Chuyển trực tiếp đặt trước thành phiếu mượn mới trong `$transaction`. |
| `DELETE` | `/api/reservations/:id` | `ADMIN`, `LIBRARIAN` | Xóa bản ghi đặt trước. |

### 2.8. Cổng Độc Giả Tự Phục Vụ (`PortalModule` — `/api/portal`)

| Method | Endpoint | Quyền yêu cầu | Mô tả nghiệp vụ |
| --- | --- | --- | --- |
| `GET` | `/api/portal/me` | JWT (`READER`) | Hồ sơ thẻ, hạn mức mượn, phiếu mượn, đặt trước và tiền phạt của riêng độc giả đang đăng nhập (chống IDOR). |
| `GET` | `/api/portal/recommendations` | JWT (`READER`) | Gợi ý Top 6 tài liệu cá nhân hóa theo lịch sử thể loại/tác giả. |
| `POST` | `/api/portal/loans/:id/renew` | JWT (`READER`) | Tự gia hạn trực tuyến phiếu mượn của bản thân. |
| `POST` | `/api/portal/reservations` | JWT (`READER`) | Tự đặt trước sách trực tuyến. |
| `DELETE` | `/api/portal/reservations/:id` | JWT (`READER`) | Hủy phiếu đặt trước của bản thân. |

### 2.9. Nhà cung cấp, Thông báo, Audit Log, Báo cáo & Sao lưu Hệ thống

| Module | Endpoints chính | Quyền yêu cầu | Mô tả |
| --- | --- | --- | --- |
| **Suppliers** | `GET/POST /api/suppliers`, `GET/PUT/DELETE /api/suppliers/:id` | `ADMIN`, `LIBRARIAN` | Quản lý nhà cung cấp sách & trạng thái hợp tác. |
| **Notifications** | `GET/POST /api/notifications`, `POST /send-due-reminders`, `PATCH /read-all`, `PATCH /:id/read`, `DELETE /:id` | `ADMIN`, `LIBRARIAN` | Quản lý thông báo nội bộ & quét gửi nhắc hạn trả sách trước 3 ngày. |
| **Audit Logs** | `GET /api/audit-logs`, `POST /api/audit-logs` | `ADMIN`, `LIBRARIAN` | Tra cứu nhật ký kiểm toán hành động hệ thống. |
| **Reports** | `GET /api/reports/summary?from&to&category`, `GET /api/reports/monthly-loans` | `ADMIN`, `LIBRARIAN` | Tổng hợp KPI thật từ NeonDB, biểu đồ 6 tháng, Top 5 sách/độc giả, quá hạn. |
| **System Backup** | `GET /api/system/stats`, `GET /api/system/backup`, `POST /api/system/restore` | `ADMIN` | Thống kê 10 bảng, xuất snapshot JSON (ẩn `passwordHash`) & khôi phục trong `$transaction`. |
