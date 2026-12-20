# ADR-0002: Stateless JWT, phân quyền RBAC 3 tầng và vùng Vercel `sin1`

Trạng thái: Accepted
Ngày: 2026-12-10

## 1. Bối cảnh

Hệ thống triển khai tách 2 project trên Vercel (`backend/` và `frontend/`) kết nối tới PostgreSQL tại Singapore (NeonDB):

- Ở cấu hình mặc định của Vercel, Serverless Function chạy ở Mỹ (`iad1`) gọi qua database tại Singapore gây độ trễ 4 đến 5 giây mỗi yêu cầu.
- Nếu mỗi API request đều truy vấn lại bảng `users` trong `JwtStrategy.validate()`, số lượt gọi DB bị nhân lên không cần thiết.
- Hệ thống phục vụ 2 phân hệ song song: Cổng quản trị (`ADMIN`, `LIBRARIAN`) và Cổng độc giả (`READER`).

## 2. Quyết định

1. Ghim cùng vùng `sin1` (Singapore) trong cả `backend/vercel.json` và `frontend/vercel.json` để đặt serverless API gần database.
2. Dùng Stateless JWT: lưu sẵn `sub`, `email`, `name`, `role`, `roleEnum`, `readerId`, `readerCard` trong token đã ký để `JwtStrategy.validate()` xác thực trực tiếp (0 truy vấn DB cho các request thông thường).
3. Với luồng quên mật khẩu (`POST /api/auth/forgot-password`), ký `challengeToken` chứa `otpHash` (hạn 10 phút) để hoạt động ổn định trên môi trường serverless không chia sẻ bộ nhớ RAM giữa các container.
4. Phân quyền RBAC 3 tầng và kiểm tra sở hữu dữ liệu: `RolesGuard` kiểm tra `@Roles(UserRole.ADMIN)` cho `/users`, `/system` và `@Roles(UserRole.ADMIN, UserRole.LIBRARIAN)` cho các nghiệp vụ thư viện; `PortalModule` lấy `readerId` trực tiếp từ JWT để độc giả chỉ thao tác trên dữ liệu của chính mình.

## 3. Hệ quả

Giảm đáng kể độ trễ API trên Vercel và loại bỏ phụ thuộc session trên RAM. Khi thủ thư khóa thẻ độc giả (`LOCKED`), `PortalService` và `LoansService` vẫn truy vấn `Reader.status` trực tiếp từ DB trước khi cho mượn, gia hạn hoặc đặt trước để trạng thái khóa có hiệu lực ngay.
