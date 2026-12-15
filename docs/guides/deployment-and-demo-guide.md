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
3. Chạy đồng bộ schema (bao gồm bảng `users` với vai trò `STUDENT`, `isActive`, `readerId`, cùng `studentCode` & `faculty` trên `readers`) và nạp dữ liệu mẫu:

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
4. Deploy và kiểm tra `https://<backend-domain>.vercel.app/api/docs` (Swagger UI).

### Bước B — Deploy Frontend (`frontend/`)
1. Import **cùng GitHub repository**, chọn **Root Directory** = `frontend`, Framework Preset = **Next.js**.
2. Khai báo `NEXT_PUBLIC_API_BASE_URL=https://<backend-domain>.vercel.app/api`.
3. Deploy xong, quay lại Backend trên Vercel cập nhật `FRONTEND_URL=https://<frontend-domain>.vercel.app` và nhấn **Redeploy**.

---

## 4. Kịch Bản Demo 5 Phút Dành Cho Giảng Viên Chấm Đồ Án

1. **Đăng ký Sinh viên & Factory + Transaction (1 phút)**:
   - Mở `/register`, đăng ký sinh viên mới (nhập MSSV, Khoa CNTT, Email, Mật khẩu).
   - Quan sát hệ thống cấp tự động thẻ `LIB-2026-XXX`, chuyển thẳng vào **Cổng Sinh Viên (`/portal`)**, hiển thị hạn mức 5 cuốn/14 ngày (`BorrowingPolicyFactory`) và danh sách **Gợi ý học liệu cá nhân hóa**.
2. **Quản lý Người dùng & RBAC 3 tầng (1 phút)**:
   - Đăng nhập **Admin** (`admin@library.vn` / `admin123`) → mở `/users`.
   - Lọc theo vai trò `Sinh viên`, bấm nút **Khóa tài khoản** → chứng minh trạng thái `User.isActive` và `Reader.status` đồng bộ khóa, đồng thời sinh viên không thể đăng nhập lại (`403`).
3. **Lưu thông Mượn / Trả từng cuốn & Strategy + State Pattern (1.5 phút)**:
   - Mở `/loans/create`, lập phiếu mượn nhiều cuốn (thử mượn sách đang `Bảo trì` để thấy `BookStateFactory` chặn).
   - Mở `/loans/return`, thử trả 1 cuốn lẻ + chọn 1 cuốn hư hỏng để thấy `FineStrategyFactory` tự động tính tiền phạt theo hạng độc giả và phát sự kiện **Observer** ghi vào `/audit-log` + `/notifications`.
4. **Đặt trước → Fulfill, Báo cáo & Backup/Restore (1.5 phút)**:
   - Mở `/reservations` → bấm chuyển đặt trước thành phiếu mượn (`POST /reservations/:id/fulfill`).
   - Mở `/reports` lọc theo thời gian/thể loại, xem 3 biểu đồ Chart.js & xuất CSV/PDF.
   - Mở `/system` → bấm tải bản sao lưu JSON (xác minh không rò rỉ `passwordHash`).
   - Mở `/api/docs` để xem tài liệu OpenAPI Swagger tương tác của toàn bộ 13 modules.
