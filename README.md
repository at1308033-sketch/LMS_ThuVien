# LMS Thư Viện — Next.js + NestJS + NeonDB (Vercel Ready)

Hệ thống Quản lý Thư viện được phục dựng hoàn chỉnh cho đồ án môn **Thiết kế hệ thống hướng đối tượng**.

## Cấu trúc thư mục

- `backend/` — NestJS 11 + Prisma 6 + NeonDB (PostgreSQL) + Vercel Serverless (`api/index.js` + `vercel.json`) + Swagger + Jest Unit Tests
- `frontend/` — Next.js 15 (App Router) + TypeScript + Tailwind CSS + Chart.js + 25 ảnh bìa sách tại `public/covers/`
- `docs/OOAD_ARCHITECTURE.md` — Tài liệu thiết kế OOAD, SOLID, 5 Design Patterns, sơ đồ UML Class, ERD, Sequence

---

## Hướng dẫn Push Repo mới & Deploy trực tiếp trên Vercel Web

### Bước 1: Tạo Database trên NeonDB & khởi tạo dữ liệu
1. Truy cập [https://console.neon.tech](https://console.neon.tech) → tạo project PostgreSQL mới.
2. Sao chép 2 chuỗi kết nối từ NeonDB Dashboard:
   - `DATABASE_URL` (chọn **Pooled connection** — có `-pooler` và `?sslmode=require`)
   - `DIRECT_URL` (bỏ chọn Pooled — kết nối trực tiếp để Prisma push schema)
3. Chạy 1 lần duy nhất từ máy để tạo bảng & nạp dữ liệu mẫu lên NeonDB (sau khi dán 2 chuỗi trên vào `backend/.env`):
   ```powershell
   cd backend
   npm run prisma:push
   npm run prisma:seed
   ```

### Bước 2: Push lên GitHub Repo mới
Từ thư mục gốc dự án (file `.gitignore` đã tự loại trừ `node_modules`, `.env`, `LMS_ThuVien/`, `LMS_ThuVien_Backend/`):
```powershell
git init
git add .
git commit -m "feat: rebuild LMS ThuVien with Next.js, NestJS, NeonDB (OOAD)"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<TEN-REPO-MOI>.git
git push -u origin main
```

### Bước 3: Deploy Backend (NestJS) trên Vercel Web
1. Mở [https://vercel.com/new](https://vercel.com/new) → **Import** GitHub repo vừa tạo.
2. Đặt **Project Name** (ví dụ `lms-thuvien-api`).
3. Tại mục **Root Directory**, nhấn **Edit** và chọn **`backend`**.
4. Framework Preset giữ nguyên **Other** (`backend/vercel.json` đã cấu hình sẵn build NestJS + Prisma + Serverless rewrite).
5. Mở **Environment Variables** và thêm:
   - `DATABASE_URL` = *(chuỗi Pooled của NeonDB)*
   - `DIRECT_URL` = *(chuỗi Direct của NeonDB)*
   - `JWT_SECRET` = *(chuỗi bí mật bất kỳ, ví dụ `lms-thuvien-jwt-secret-2026`)*
   - `JWT_EXPIRES_IN` = `7d`
   - `FRONTEND_URL` = `*` *(sau khi deploy Frontend xong sẽ cập nhật lại thành domain Frontend)*
6. Nhấn **Deploy**. Sau khi xong, kiểm tra `https://<backend-domain>.vercel.app/api/health` và Swagger tại `https://<backend-domain>.vercel.app/api/docs`.

### Bước 4: Deploy Frontend (Next.js) trên Vercel Web
1. Mở lại [https://vercel.com/new](https://vercel.com/new) → **Import** **cùng GitHub repo đó**.
2. Đặt **Project Name** (ví dụ `lms-thuvien-web`).
3. Tại mục **Root Directory**, nhấn **Edit** và chọn **`frontend`**.
4. Framework Preset sẽ tự nhận **Next.js**.
5. Mở **Environment Variables** và thêm:
   - `NEXT_PUBLIC_API_BASE_URL` = `https://<backend-domain>.vercel.app/api`
6. Nhấn **Deploy**.
7. *(Khuyến nghị bảo mật)* Quay lại Project Backend trên Vercel Web → **Settings → Environment Variables** → sửa `FRONTEND_URL` thành `https://<frontend-domain>.vercel.app` rồi nhấn **Redeploy**.

---

## Tài khoản đăng nhập mẫu (sau khi seed NeonDB)
- **Admin:** `admin@library.vn` / `admin123`
- **Thủ thư:** `librarian@library.vn` / `123456`
