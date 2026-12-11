# FEC — FPTU English Club Fullstack Platform (Phase 2)

Hệ thống quản lý & học tập tiếng Anh toàn diện cho **FPTU English Club (FEC)** theo giao diện thương hiệu FEC (Đỏ Crimson `#dd2b2b` / Trắng tinh gọn, song ngữ VI/EN).

## Kiến trúc công nghệ
- **Backend**: Java 17 + Spring Boot 3.3.4 (`fec-backend/fec-backend`)
  - Spring Security + JWT (Access Token 15 phút, Refresh Token 7 ngày) + BCrypt
  - PostgreSQL 16 + Redis 7 (`docker-compose.yml`), kèm profile `local` (H2 PostgreSQL-mode + in-memory fallback) khi không bật Docker
  - Concurrency Control (`@Lock(PESSIMISTIC_WRITE)`) chống overbooking khi đăng ký sự kiện + vé UUID v4
  - Check-in QR thời gian thực (Idempotent) + xuất Chứng chỉ PDF hàng loạt (`OpenPDF` + `@Async` ThreadPool) + trang tra cứu public `/verify/{code}`
  - SMTP Email (`spring-boot-starter-mail` + `EmailDispatchLog`)
  - AI English Tutor 24/7 & Writing Coach (hỗ trợ `GEMINI_API_KEY` / `OPENAI_API_KEY` + engine thông minh tích hợp sẵn) & cơ chế Deep-Link tự động dẫn tới tài liệu ôn tập
- **Frontend**: Next.js 16 (App Router) + React 19 + TypeScript (`fec-frontend`)
  - `html5-qrcode` (Camera web quét mã QR Check-in) & `qrcode` (hiển thị vé điện tử QR)

## Hướng dẫn chạy hệ thống

### 1. Khởi chạy Database & Redis (Docker)
```bash
docker compose up -d
```

### 2. Chạy Backend (Spring Boot — port `8080`)
- Với PostgreSQL + Redis (mặc định):
```bash
cd fec-backend/fec-backend
./mvnw.cmd spring-boot:run
```
- Hoặc chạy nhanh không cần Docker (profile `local`):
```bash
cd fec-backend/fec-backend
./mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"
```

### 3. Chạy Frontend (Next.js — port `3000`)
```bash
cd fec-frontend
npm install
npm run dev
```

## Tài khoản chính (khởi tạo mặc định)
| Vai trò | Email | Mật khẩu |
|---|---|---|
| **ADMIN** | `admin@fec.fpt.edu.vn` | `Admin@123` |
| **MEMBER** | `member@fec.fpt.edu.vn` | `Member@123` |

## Biến môi trường tùy chọn (Production / Email / LLM)
- `GEMINI_API_KEY` hoặc `OPENAI_API_KEY`: Kích hoạt LLM trực tuyến cho Gia sư AI 24/7 & Sửa bài viết
- **Gửi email tự động qua HTTPS (khuyên dùng cho Render Free-Tier vì Render chặn cổng SMTP 587/465):**
  - `BREVO_API_KEY` + `MAIL_FROM` *(khuyên dùng — miễn phí 300 email/ngày, xác thực trực tiếp bằng Gmail cá nhân)*
  - Hoặc `RESEND_API_KEY` + `MAIL_FROM` *(miễn phí 3.000 email/tháng)*
- **Hoặc gửi email qua SMTP (Local / VPS mở cổng 587):**
  - `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` *(Gmail App Password)*, `MAIL_FROM`
- `NEXT_PUBLIC_API_URL`: URL Backend API cho Frontend (mặc định `http://localhost:8080/api`)
