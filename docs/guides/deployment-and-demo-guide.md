# Hướng Dẫn Cài Đặt, Triển Khai Vercel + NeonDB & Kịch Bản Demo Chấm Đồ Án

Tài liệu hướng dẫn từng bước thiết lập môi trường chạy cục bộ, triển khai Dual Vercel (`sin1`) kết nối NeonDB Singapore, và kịch bản trình diễn 5 phút dành cho buổi bảo vệ đồ án môn **Thiết kế Hệ thống Hướng Đối Tượng**.

---

## 1. Biến Môi Trường Yêu Cầu (Chỉ Khai Báo Tên Biến)

### Backend (`backend/.env` hoặc Vercel Backend Environment Variables)

| Biến môi trường | Bắt buộc | Mô tả |
| --- | :---: | --- |
| `DATABASE_URL` | Có | Chuỗi kết nối **Pooled** của NeonDB PostgreSQL (có `-pooler` và `?sslmode=require`). |
| `DIRECT_URL` | Có | Chuỗi kết nối **Direct** của NeonDB PostgreSQL (dùng cho `prisma db push` / migrate). |
| `JWT_SECRET` | Có | Chuỗi bí mật ký Stateless JWT (khuyến nghị chuỗi ngẫu nhiên ≥ 32 ký tự). |
| `JWT_EXPIRES_IN` | Không | Thời hạn token (mặc định `7d`). |
| `FRONTEND_URL` | Có | Domain Frontend được phép gọi API (CORS allowlist). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Không | Cấu hình gửi email thật (OTP & thông báo đặt trước). Nếu bỏ trống, hệ thống tự chuyển chế độ demo an toàn. |

### Frontend (`frontend/.env.local` hoặc Vercel Frontend Environment Variables)

| Biến môi trường | Bắt buộc | Mô tả |
| --- | :---: | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Có | URL gốc của Backend API (ví dụ `http://localhost:4000/api` hoặc `https://<backend-domain>.vercel.app/api`). |

---

## 2. Quy Trình Cài Đặt & Khởi Tạo Dữ Liệu NeonDB

1. Tạo project PostgreSQL (khuyến nghị vùng **Asia Pacific — Singapore**) tại [console.neon.tech](https://console.neon.tech).
2. Điền `DATABASE_URL` và `DIRECT_URL` vào `backend/.env`.
3. Chạy đẩy schema & nạp dữ liệu mẫu (25 đầu sách, 5 độc giả, 3 nhà cung cấp, phiếu mượn, phạt & tài khoản Admin/Thủ thư):

```powershell
cd backend
npm install
npm run prisma:push
npm run prisma:seed
```

4. Kiểm tra build & toàn bộ Unit Tests trước khi chạy:

```powershell
cd backend; npm run build; npm test
cd frontend; npm install; npm run build
```

---

## 3. Triển Khai Dual Project Trên Vercel Web (`sin1`)

Cả `backend/vercel.json` và `frontend/vercel.json` đều đã ghim `"regions": ["sin1"]` để đặt Serverless Function sát cạnh NeonDB Singapore.

### Bước A — Deploy Backend (`backend/`)
1. Vào [vercel.com/new](https://vercel.com/new) → Import GitHub repository `LMS_ThuVien`.
2. Chọn **Root Directory** = `backend`, Framework Preset = **Other**.
3. Khai báo các biến môi trường ở Mục 1 (`DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `FRONTEND_URL`).
4. Deploy và kiểm tra `https://<backend-domain>.vercel.app/api/health` cùng Swagger tại `https://<backend-domain>.vercel.app/api/docs`.

### Bước B — Deploy Frontend (`frontend/`)
1. Import **cùng GitHub repository**, chọn **Root Directory** = `frontend`, Framework Preset = **Next.js**.
2. Khai báo `NEXT_PUBLIC_API_BASE_URL=https://<backend-domain>.vercel.app/api`.
3. Deploy xong, quay lại Backend trên Vercel cập nhật `FRONTEND_URL=https://<frontend-domain>.vercel.app` và nhấn **Redeploy**.

---

## 4. Kịch Bản Demo 5 Phút Dành Cho Giảng Viên Chấm Đồ Án

1. **Xác thực 2 phân hệ, RBAC & Bảo mật (1 phút)**:
   - Mở `/login`, đăng nhập **Admin** (`admin@library.vn` / `admin123`), giới thiệu bảng điều khiển `/dashboard` và trang phân quyền nhân sự `/users` (chỉ Admin truy cập được).
   - Giới thiệu luồng **Quên mật khẩu OTP 6 số** (`/forgot-password`) và cơ chế khóa 15p sau 5 lần sai (`auth.service.spec.ts`).
2. **Độc giả, Hạn mức Strategy & Lưu thông Mượn/Trả từng cuốn (1.5 phút)**:
   - Mở `/readers` giới thiệu 3 nhóm độc giả (`Sinh viên`, `Giảng viên`, `Độc giả tự do`) tương ứng 3 lớp `IBorrowingPolicyStrategy`.
   - Mở `/loans/create`, lập phiếu mượn nhiều cuốn (thử chọn sách `Bảo trì` để chứng minh `BookStateFactory` chặn).
   - Mở `/loans/return`, trả 1 cuốn lẻ + đánh dấu hư hỏng để chứng minh `FineStrategyFactory` tự động tính phạt và **Observer Pattern** tự ghi `/audit-log` + `/notifications`.
3. **Đặt trước → Fulfill & Cổng Độc Giả Tự Phục Vụ (1.5 phút)**:
   - Mở `/reservations` → bấm chuyển đặt trước thành phiếu mượn (`POST /reservations/:id/fulfill`).
   - Đăng xuất và đăng nhập **Cổng Độc Giả (`/portal`)** bằng `bac@gmail.com` / `LIB-2026-346` để demo **Gợi ý tài liệu cá nhân hóa**, đặt trước trực tuyến và tự gia hạn.
4. **Báo cáo, Backup/Restore & Swagger OpenAPI (1 phút)**:
   - Mở `/reports` lọc theo thời gian/thể loại, xem 3 biểu đồ Chart.js & xuất CSV/PDF.
   - Mở `/system` → bấm xuất Backup JSON (xác minh không rò rỉ `passwordHash`).
   - Mở `/api/docs` xem đặc tả OpenAPI tương tác của toàn bộ 13 modules.
