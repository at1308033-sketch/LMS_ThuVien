# Hướng dẫn cài đặt, triển khai Vercel + NeonDB và kịch bản demo

Hướng dẫn thiết lập môi trường chạy cục bộ, triển khai 2 project Vercel (`sin1`) kết nối NeonDB Singapore, và các bước trình diễn khi bảo vệ đồ án môn Thiết kế Hệ thống Hướng Đối Tượng.

## 1. Biến môi trường cần khai báo

### Backend (`backend/.env` hoặc Vercel Backend Environment Variables)

| Biến môi trường | Bắt buộc | Mô tả |
| --- | :---: | --- |
| `DATABASE_URL` | Có | Chuỗi kết nối Pooled của NeonDB PostgreSQL (có `-pooler` và `?sslmode=require`). |
| `DIRECT_URL` | Có | Chuỗi kết nối Direct của NeonDB PostgreSQL (dùng cho `prisma db push` / migrate). |
| `JWT_SECRET` | Có | Chuỗi bí mật ký Stateless JWT (khuyến nghị từ 32 ký tự trở lên). |
| `JWT_EXPIRES_IN` | Không | Thời hạn token (mặc định `7d`). |
| `FRONTEND_URL` | Có | Domain Frontend được phép gọi API (CORS allowlist). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Không | Cấu hình gửi email thật cho OTP và thông báo đặt trước. Nếu bỏ trống, API quên mật khẩu trả `demoOtp` để thử nghiệm. |

### Frontend (`frontend/.env.local` hoặc Vercel Frontend Environment Variables)

| Biến môi trường | Bắt buộc | Mô tả |
| --- | :---: | --- |
| `NEXT_PUBLIC_API_BASE_URL` | Có | URL gốc của Backend API (ví dụ `http://localhost:4000/api` hoặc `https://<backend-domain>.vercel.app/api`). |

## 2. Cài đặt và khởi tạo dữ liệu NeonDB

1. Tạo project PostgreSQL (chọn vùng Asia Pacific - Singapore) tại [console.neon.tech](https://console.neon.tech).
2. Điền `DATABASE_URL` và `DIRECT_URL` vào `backend/.env`.
3. Đẩy schema và nạp dữ liệu mẫu (25 đầu sách, 5 độc giả, 3 nhà cung cấp, phiếu mượn, tiền phạt và tài khoản Admin/Thủ thư):

```powershell
cd backend
npm install
npm run prisma:push
npm run prisma:seed
```

4. Kiểm tra biên dịch và unit test trước khi chạy:

```powershell
cd backend; npm run build; npm test
cd frontend; npm install; npm run build
```

## 3. Triển khai 2 project trên Vercel Web (`sin1`)

Cả `backend/vercel.json` và `frontend/vercel.json` đều đã cấu hình `"regions": ["sin1"]` để đặt Serverless Function ở Singapore cùng vùng với NeonDB.

### Deploy Backend (`backend/`)
1. Vào [vercel.com/new](https://vercel.com/new) và import repository `LMS_ThuVien`.
2. Chọn Root Directory = `backend`, giữ Framework Preset = `Other`.
3. Khai báo các biến môi trường ở Mục 1 (`DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `FRONTEND_URL`).
4. Deploy xong, kiểm tra `https://<backend-domain>.vercel.app/api/health` và Swagger tại `https://<backend-domain>.vercel.app/api/docs`.

### Deploy Frontend (`frontend/`)
1. Import lại cùng repository đó, chọn Root Directory = `frontend`, Framework Preset = `Next.js`.
2. Khai báo `NEXT_PUBLIC_API_BASE_URL=https://<backend-domain>.vercel.app/api`.
3. Deploy xong, quay lại project Backend trên Vercel cập nhật `FRONTEND_URL=https://<frontend-domain>.vercel.app` và nhấn Redeploy.

## 4. Kịch bản demo 5 phút cho buổi chấm đồ án

1. **Đăng nhập, phân quyền và khôi phục mật khẩu (1 phút)**: Mở `/login`, đăng nhập tài khoản Admin (`admin@library.vn` / `admin123`), kiểm tra `/dashboard` và `/users` (chỉ Admin mở được); giới thiệu `/forgot-password` (OTP 6 số) và test khóa 5 lần sai trong `auth.service.spec.ts`.
2. **Độc giả, hạn mức mượn và trả sách từng cuốn (1,5 phút)**: Mở `/readers` xem 3 nhóm (`Sinh viên`, `Giảng viên`, `Độc giả tự do`). Sang `/loans/create` lập phiếu mượn nhiều cuốn (thử chọn sách `Bảo trì` để thấy kiểm tra trạng thái chặn lại), rồi sang `/loans/return` trả lẻ 1 cuốn kèm hư hỏng để xem hệ thống tính phạt theo nhóm độc giả và ghi tự động sang `/audit-log` + `/notifications`.
3. **Đặt trước và Cổng độc giả (1,5 phút)**: Mở `/reservations`, bấm `Lập phiếu mượn` để chuyển đặt trước thành phiếu mượn (`POST /reservations/:id/fulfill`). Đăng xuất và đăng nhập Cổng độc giả (`/portal`) bằng `bac@gmail.com` / `LIB-2026-346` để thử gợi ý sách, đặt trước và tự gia hạn.
4. **Báo cáo, sao lưu dữ liệu và Swagger (1 phút)**: Mở `/reports` lọc theo ngày/thể loại và xem biểu đồ; mở `/system` tải bản sao lưu JSON (kiểm tra file không chứa `passwordHash`); mở `/api/docs` xem tài liệu Swagger của 13 module.
