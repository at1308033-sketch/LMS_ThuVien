# ADR-0002: Stateless JWT, Phân Quyền RBAC 3 Tầng & Ghim Vùng Vercel `sin1`

- **Trạng thái**: Accepted
- **Ngày**: 2026-12-10

## 1. Bối cảnh (Context)

Hệ thống triển khai theo mô hình Dual Vercel Serverless (`backend/` và `frontend/`) kết nối tới **NeonDB PostgreSQL tại Singapore**:
- Ở cấu hình mặc định, Vercel chạy Serverless Functions tại Mỹ (`iad1`) gọi qua DB Singapore gây độ trễ 4–5 giây mỗi request.
- Nếu mỗi API call đều truy vấn lại bảng `users` trong `JwtStrategy.validate()`, mỗi thao tác UI sẽ phát sinh thêm 1 vòng kết nối DB thừa.
- Hệ thống cần phục vụ đồng thời 2 phân hệ: Cổng Quản trị (`ADMIN`, `LIBRARIAN`) và Cổng Độc Giả tự phục vụ (`READER`).

## 2. Quyết định (Decision)

1. **Ghim đồng bộ vùng `sin1` (Singapore)** trong cả `backend/vercel.json` và `frontend/vercel.json` để đặt Serverless Function sát cạnh NeonDB Singapore.
2. **Stateless JWT Payload**: Nhúng sẵn `sub`, `email`, `name`, `role`, `roleEnum`, `readerId`, `readerCard` vào JWT đã ký. `JwtStrategy.validate()` xác thực trực tiếp từ payload (0 DB roundtrip cho mỗi request thông thường).
3. **Stateless OTP Reset**: `POST /api/auth/forgot-password` ký `challengeToken` chứa `otpHash` (hiệu lực 10 phút) để hoạt động tin cậy ngay cả giữa các cold-start Serverless container khác nhau.
4. **RBAC 3 tầng + Chống IDOR**:
   - `RolesGuard` bảo vệ `@Roles(UserRole.ADMIN)` cho `/users`, `/system` và `@Roles(UserRole.ADMIN, UserRole.LIBRARIAN)` cho các nghiệp vụ thư viện.
   - `PortalModule` trích xuất `readerId` trực tiếp từ JWT để độc giả chỉ thao tác trên dữ liệu của chính mình.

## 3. Hệ quả (Consequences)

- **Ưu điểm**: Giảm mạnh độ trễ API trên Vercel + NeonDB; tương thích 100% với môi trường serverless không lưu session trên RAM.
- **Đánh đổi**: Khi thay đổi trạng thái thẻ `Reader` sang `LOCKED`, `PortalService` và `LoansService` vẫn kiểm tra `Reader.status` trực tiếp từ DB ở các thao tác mượn/gia hạn/đặt trước để đảm bảo hiệu lực tức thời.
