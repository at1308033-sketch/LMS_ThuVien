# ADR-0002: Stateless JWT, RBAC 3 Tầng (Kèm Tài Khoản Sinh Viên) & Ghim Vùng Vercel `sin1`

- **Trạng thái**: Accepted
- **Ngày**: 2026-12-15

## 1. Bối cảnh (Context)

Hệ thống được triển khai theo mô hình Dual Vercel Serverless (`backend/` và `frontend/`) kết nối tới **NeonDB PostgreSQL tại Singapore**:
- Ở cấu hình mặc định, Vercel chạy Serverless Functions tại Mỹ (`iad1`) gọi qua DB Singapore gây độ trễ 4–5 giây mỗi request.
- Nếu mỗi request đều truy vấn lại bảng `users` trong `JwtStrategy.validate()`, mỗi thao tác UI sẽ phát sinh thêm 1 vòng kết nối mạng thừa.
- Nâng cấp môi trường từ phổ thông lên đại học đòi hỏi hỗ trợ thêm tài khoản **Sinh viên tự đăng ký (`UserRole.STUDENT`)** bên cạnh `ADMIN`, `LIBRARIAN` và chế độ tra cứu nhanh bằng thẻ (`READER`).

## 2. Quyết định (Decision)

1. **Ghim đồng bộ vùng `sin1` (Singapore)** trong cả `backend/vercel.json` và `frontend/vercel.json` để đặt Serverless Function sát cạnh NeonDB Singapore.
2. **Stateless JWT Payload**: Đưa sẵn `sub`, `email`, `name`, `role`, `roleEnum`, `readerId`, `readerCard` vào JWT đã ký. `JwtStrategy.validate()` xác thực trực tiếp từ payload (0 DB roundtrip cho mỗi API call thông thường).
3. **RBAC 3 tầng + Bảo vệ sở hữu dữ liệu**:
   - `RolesGuard` kiểm tra `@Roles(UserRole.ADMIN)` cho `/users`, `/system` và `@Roles(UserRole.ADMIN, UserRole.LIBRARIAN)` cho các nghiệp vụ thư viện.
   - `PortalModule` trích xuất `readerId` trực tiếp từ JWT (không nhận từ query/body) để chống lỗ hổng IDOR.
4. **Liên kết 1–1 `User ↔ Reader` cho Sinh viên**:
   - Khi sinh viên tự đăng ký (`POST /api/auth/register`), hệ thống tạo/liên kết `Reader` và `User` (`STUDENT`) trong cùng một `$transaction`, giúp sinh viên dùng được cả mật khẩu, đổi mật khẩu, quên mật khẩu OTP lẫn Cổng Sinh Viên (`/portal`).

## 3. Hệ quả (Consequences)

- **Ưu điểm**: Giảm mạnh độ trễ API trên Vercel + NeonDB; tương thích hoàn toàn với môi trường serverless không lưu session trên RAM; cho phép quản trị tập trung toàn bộ người dùng (`ADMIN`, `LIBRARIAN`, `STUDENT`) tại `/users`.
- **Đánh đổi**: Khi Admin khóa tài khoản (`PATCH /users/:id/toggle-status`), trạng thái khóa có hiệu lực ngay ở lần đăng nhập kế tiếp và ngay trên thẻ `Reader` trong các nghiệp vụ mượn/gia hạn/đặt trước (do `PortalService` và `LoansService` luôn đọc `Reader.status` từ DB).
