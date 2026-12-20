# Hướng dẫn Cài đặt, Di trú NeonDB và Kịch bản Demo (THPT)

Hướng dẫn thiết lập môi trường chạy cục bộ, nâng cấp hoặc khởi tạo NeonDB Singapore bằng SQL Editor, triển khai 2 project Vercel (`sin1`), và kịch bản trình diễn 4 vai trò khi bảo vệ đồ án Thiết kế Phần mềm Hướng Đối tượng (THPT Khối 10-12).

## 1. Biến Môi trường Cần Khai báo

### Backend (`backend/.env` hoặc Vercel Backend Environment Variables)

| Biến môi trường | Bắt buộc | Mô tả |
| --- | :---: | --- |
| `DATABASE_URL` | Có | Chuỗi kết nối Pooled của NeonDB PostgreSQL (có `-pooler` và `?sslmode=require`). |
| `DIRECT_URL` | Có | Chuỗi kết nối Direct của NeonDB PostgreSQL (dùng cho `prisma db push` / migrate). |
| `JWT_SECRET` | Có | Chuỗi bí mật ký Stateless JWT (khuyến nghị từ 32 ký tự trở lên). |
| `JWT_EXPIRES_IN` | Không | Thời hạn token (mặc định `7d`). |
| `FRONTEND_URL` | Có | Domain Frontend được phép gọi API (CORS allowlist). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Không | Cấu hình gửi email SMTP cho OTP quên mật khẩu và thông báo thư viện. |

### Frontend (`frontend/.env.local` hoặc Vercel Frontend Environment Variables)

| Biến môi trường | Bắt buộc | Mô tả |
| --- | :---: | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Có | URL gốc của Backend API (ví dụ `http://localhost:4000/api` hoặc `https://<backend-domain>.vercel.app/api`). |

## 2. Khởi tạo và Nâng cấp Dữ liệu trên NeonDB

### Phương án A: Nâng cấp qua Neon SQL Editor (khuyên dùng khi mạng chặn TCP port 5432)

1. Nếu NeonDB đang ở lược đồ School LMS trước đó (có `EducationLevel`, `PRIMARY_STUDENT`, `SECONDARY_STUDENT`), mở **Neon Console -> SQL Editor**, dán và chạy [`backend/prisma/neon_thpt_migration.sql`](../../backend/prisma/neon_thpt_migration.sql) để hợp nhất chính sách về `STUDENT | TEACHER`, chuyển lớp sang Khối `10..12` và gỡ `EducationLevel`.
2. Nếu bắt đầu từ CSDL trống hoặc từ lược đồ cũ 10 bảng (`_legacy_*`): chạy [`backend/prisma/neon_school_lms_migration.sql`](../../backend/prisma/neon_school_lms_migration.sql), sau đó nạp dữ liệu khởi tạo từ script seed nội bộ trên máy local (các file seed được loại khỏi Git trong `.gitignore`).

### Phương án B: Chạy qua Prisma CLI (khi kết nối được PostgreSQL port 5432)

```powershell
cd backend
npm install
npm run prisma:generate
npm run prisma:push
# Chạy script seed nội bộ nếu có trên máy local (không đưa lên Git)
```

## 3. Triển khai 2 Project trên Vercel (`sin1`)

Cả [`backend/vercel.json`](../../backend/vercel.json) và [`frontend/vercel.json`](../../frontend/vercel.json) đều cấu hình `"regions": ["sin1"]` để đặt Serverless Function tại Singapore cùng vùng với NeonDB:

1. **Backend (`backend/`)**: Import repo trên Vercel, đặt Root Directory là `backend`, Framework Preset `Other`, cấu hình các biến môi trường ở Mục 1 và kiểm tra `/api/health`, `/api/docs`.
2. **Frontend (`frontend/`)**: Import lại repo trên Vercel, đặt Root Directory là `frontend`, Framework Preset `Next.js`, cấu hình `NEXT_PUBLIC_API_BASE_URL`, sau đó cập nhật `FRONTEND_URL` ở Backend và Redeploy.

## 4. Kịch bản Demo 5 Phút Cho Buổi Chấm Đồ Án

1. **Đăng nhập & Học vụ THPT (`/academic`, `/policies`, `/users`)**: Đăng nhập Quản trị viên (`admin@schoollib.vn` / `admin123`), trình diễn cây Năm học `2025 - 2026` -> Lớp THPT (`10A1`, `11A1`, `12A1`) -> Import hàng loạt học sinh theo lớp; mở `/policies` xem chính sách tách 2 nhóm `STUDENT` (4 cuốn, 14 ngày) và `TEACHER` (8 cuốn, 30 ngày); mở `/users` xem ma trận RBAC 4 vai trò.
2. **Danh mục & Kho Bản sao Vật lý (`/catalog`, `/inventory`)**: Đăng nhập Thủ thư (`librarian@schoollib.vn` / `123456`), trình diễn sự tách biệt giữa đầu sách `Book` (lọc theo Khối `10..12`) và từng cuốn vật lý `BookCopy` (`CP-NV12-001`..`CP-NV12-003`, tình trạng vật lý và 5 trạng thái riêng biệt).
3. **Cổng Tự phục vụ Học sinh & Giáo viên (`/portal/student`, `/portal/teacher`, `/search`)**: Đăng nhập Học sinh THPT Lớp 10A1 (`student.10a1@schoollib.vn` / `123456`) và Giáo viên (`teacher@schoollib.vn` / `123456`), tra cứu theo khối 10-12, gửi yêu cầu mượn sách và gửi đề nghị gia hạn.
4. **Duyệt giữ chỗ, Quầy giao/trả & Swagger (`/borrow-requests`, `/circulation`, `/api/docs`)**: Quay lại tài khoản Thủ thư để duyệt yêu cầu giữ chỗ bản sao (`SKIP LOCKED`), giao sách, duyệt gia hạn 2 bước, xác nhận trả sách (bao gồm tình huống hư hỏng/mất), quét quá hạn tự động (khóa quyền mượn mới cho tới khi trả sách quá hạn, không thu phạt tiền mặt theo ngày) và mở `/api/docs` xem OpenAPI Swagger.
