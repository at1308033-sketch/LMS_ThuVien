# 📚 LMS Thư Viện Đại Học — Hệ Thống Quản Lý Thư Viện Hướng Đối Tượng (OOAD)

![Next.js](https://img.shields.io/badge/Frontend-Next.js%2015%20%7C%20React%2019-000000?style=flat-square&logo=nextdotjs)
![NestJS](https://img.shields.io/badge/Backend-NestJS%2011%20%7C%20TypeScript%205.8-E0234E?style=flat-square&logo=nestjs)
![Prisma](https://img.shields.io/badge/ORM-Prisma%206%20%7C%20NeonDB%20PostgreSQL-2D3748?style=flat-square&logo=prisma)
![Vercel](https://img.shields.io/badge/Deploy-Vercel%20(sin1%20Singapore)-000000?style=flat-square&logo=vercel)
![Jest](https://img.shields.io/badge/Unit%20Tests-9%2F9%20Suites%20%7C%2028%2F28%20PASS-16A34A?style=flat-square&logo=jest)

Đồ án môn học **Thiết kế Hệ thống Hướng Đối Tượng (TKPMHĐT — HCMUTE)** — xây dựng trọn vẹn hệ thống **Quản lý Thư viện Đại học** thuần phần mềm theo chuẩn **OOAD**, **5 nguyên lý SOLID**, **5 Design Patterns (GoF & Enterprise)**, phân quyền **RBAC 3 tầng** (`Admin`, `Thủ thư`, `Sinh viên / Độc giả`) và triển khai thực tế trên **Vercel (`sin1`) + NeonDB PostgreSQL**.

---

## Mục Lục

1. [Tổng quan đề tài & Phạm vi hệ thống](#1-tổng-quan-đề-tài--phạm-vi-hệ-thống)
2. [Kiến trúc hệ thống phân lớp (Layered OOAD Architecture)](#2-kiến-trúc-hệ-thống-phân-lớp-layered-ooad-architecture)
3. [Thiết kế Hệ thống Hướng Đối Tượng (OOAD)](#3-thiết-kế-hệ-thống-hướng-đối-tượng-ooad)
   - [3.1. Mô hình 10 Đối tượng Miền (Domain Object Model)](#31-mô-hình-10-đối-tượng-miền-domain-object-model)
   - [3.2. Áp dụng 5 Nguyên lý SOLID](#32-áp-dụng-5-nguyên-lý-solid)
   - [3.3. Áp dụng 5 Design Patterns & UML Class Diagram](#33-áp-dụng-5-design-patterns--uml-class-diagram)
   - [3.4. Sơ đồ Use Case Tổng quát](#34-sơ-đồ-use-case-tổng-quát)
   - [3.5. Sơ đồ Trạng thái (State Machine Diagrams)](#35-sơ-đồ-trạng-thái-state-machine-diagrams)
   - [3.6. Các Luồng Nghiệp Vụ & Sơ đồ Tuần tự (Workflows & Sequence Diagrams)](#36-các-luồng-nghiệp-vụ--sơ-đồ-tuần-tự-workflows--sequence-diagrams)
   - [3.7. Sơ đồ Cơ sở dữ liệu (ERD — 3NF)](#37-sơ-đồ-cơ-sở-dữ-liệu-erd--3nf)
4. [Ảnh Chụp Giao Diện Hệ Thống (UI Screenshots)](#4-ảnh-chụp-giao-diện-hệ-thống-ui-screenshots)
5. [Bộ Tài Liệu Chuyên Sâu Bổ Sung Cho Giảng Viên](#5-bộ-tài-liệu-chuyên-sâu-bổ-sung-cho-giảng-viên)
6. [Kết Quả Kiểm Thử Tự Động & Biên Dịch](#6-kết-quả-kiểm-thử-tự-động--biên-dịch)
7. [Hướng Dẫn Cài Đặt Local, Deploy Vercel & Tài Khoản Demo](#7-hướng-dẫn-cài-đặt-local-deploy-vercel--tài-khoản-demo)

---

## 1. Tổng Quan Đề Tài & Phạm Vi Hệ Thống

- **Môi trường nghiệp vụ**: Nâng cấp hoàn chỉnh từ mô hình thư viện phổ thông sang **Thư viện Đại học** với đối tượng trọng tâm là **Sinh viên** (có MSSV, Khoa/Ngành, tự đăng ký tài khoản trực tuyến, nhận thẻ thư viện điện tử `LIB-YYYY-XXX` tự động, quản lý mật khẩu & OTP khôi phục) bên cạnh **Giảng viên**, **Thủ thư** và **Quản trị viên**.
- **Phạm vi**: 100% phần mềm (không tích hợp phần cứng máy quét mã vạch/RFID), đáp ứng đầy đủ vòng đời nghiệp vụ:
  - **Xác thực & Quản trị người dùng**: Đăng nhập thống nhất (`Admin` / `Thủ thư` / `Sinh viên`), Sinh viên tự đăng ký (`/register`), chống brute-force 5 lần (`429`), Quên mật khẩu OTP 6 số, Quản trị người dùng RBAC (`/users`) kèm khóa/mở khóa đồng bộ thẻ thư viện.
  - **Kho sách & Lưu thông**: Quản lý sách (ảnh bìa, bảo trì, gợi ý sách liên quan), Nhà cung cấp, Lập phiếu mượn (kiểm tra hạn mức Strategy & State sách), Hủy phiếu trong 10p, **Trả từng cuốn riêng lẻ** hoặc toàn bộ, Gia hạn (quầy & trực tuyến), In biên lai `@media print`.
  - **Đặt trước, Phạt & Thông báo**: Hàng chờ đặt trước & chuyển trực tiếp thành phiếu mượn (`fulfill`), Tính phạt Strategy Pattern theo hạng độc giả, Nhắc hạn trả trước 3 ngày, Thông báo đa kênh (In-App / Email), Nhật ký kiểm toán Audit Log.
  - **Báo cáo & Vận hành**: Dashboard KPI + 3 biểu đồ Chart.js lọc theo ngày/thể loại, Xuất CSV & PDF, Sao lưu/Khôi phục JSON trong `$transaction` (`/system`), Cổng Sinh Viên tự phục vụ (`/portal`).

---

## 2. Kiến Trúc Hệ Thống Phân Lớp (Layered OOAD Architecture)

```mermaid
flowchart TB
    subgraph FE["Presentation Layer — Next.js 15 App Router (28 Routes, Vercel sin1)"]
        UI["Admin / Thủ thư UI & Cổng Sinh Viên (/portal, /register)"]
        AUTHCTX["AuthContext (JWT & RBAC Navigation)"]
        AXIOS["Centralized Axios Client (frontend/src/services/api.ts)"]
        UI --> AUTHCTX --> AXIOS
    end

    subgraph PIPE["Security & Validation Layer — NestJS 11"]
        GUARD["JwtAuthGuard (Stateless) + RolesGuard (@Roles)"]
        DTO["Global ValidationPipe (class-validator)"]
        EXC["PrismaExceptionFilter (P2002 / P2025 / P2003)"]
    end

    subgraph MOD["Application Layer — 13 Feature Modules"]
        CTRL["Thin Controllers (REST + Swagger /api/docs)"]
        SVC["Domain Services (ACID $transaction Orchestration)"]
        CTRL --> SVC
    end

    subgraph CORE["OOAD Domain Core — backend/src/core/"]
        PAT["Strategy (×3) • State (×2) • Factory (×4) • Observer • Repository"]
    end

    subgraph DB["Persistence Layer — NeonDB PostgreSQL (Singapore)"]
        PRISMA["Prisma ORM 6 (10 Normalized Tables, 9 Enums)"]
    end

    AXIOS -->|HTTPS JSON + Bearer JWT| GUARD --> DTO --> CTRL
    SVC --> PAT
    SVC --> PRISMA
    PAT -.->|Domain Events & Repositories| PRISMA
    CTRL -.-> EXC
```

| Thư mục | Công nghệ | Vai trò |
| --- | --- | --- |
| [`backend/`](./backend) | NestJS 11, Prisma 6, NeonDB PostgreSQL, Passport JWT, EventEmitter2, Swagger, Jest 29 | REST API phân lớp hướng đối tượng, 13 feature modules, `src/core/` chứa 5 Design Patterns, Vercel Serverless (`api/index.js`). |
| [`frontend/`](./frontend) | Next.js 15 (App Router), React 19, TypeScript 5.8, Tailwind CSS 3.4, Chart.js, Axios | 28 trang giao diện responsive full-width (Quản trị, Đăng ký Sinh viên, Cổng Sinh Viên), 25 ảnh bìa sách tại `public/covers/`. |
| [`docs/`](./docs) | Markdown + Mermaid UML + PNG Screenshots | Bộ hồ sơ thiết kế OOAD, Use Cases, API Spec, ADRs, Báo cáo QA và 12 ảnh chụp giao diện thực tế. |

---

## 3. Thiết Kế Hệ Thống Hướng Đối Tượng (OOAD)

### 3.1. Mô Hình 10 Đối Tượng Miền (Domain Object Model)

Hệ thống phân tách rõ 3 nhóm lớp **BCE (Boundary – Control – Entity)** và chuẩn hóa 10 thực thể miền trên NeonDB PostgreSQL:

| # | Đối tượng (Entity) | Khóa chính | Thuộc tính & Trạng thái chính | Vai trò & Luật nghiệp vụ cốt lõi |
| :-: | --- | --- | --- | --- |
| 1 | **User** | `id` (`Int`) | `email`, `passwordHash`, `role` (`ADMIN \| LIBRARIAN \| STUDENT`), `isActive`, `readerId` (1–1) | Tài khoản xác thực tập trung; Sinh viên tự đăng ký liên kết 1–1 với `Reader`; chặn tự khóa/xóa & luôn giữ ≥ 1 `ADMIN`. |
| 2 | **Reader** | `id` (`RD-*`) | `card` (`LIB-YYYY-XXX`), `studentCode` (MSSV), `faculty` (Khoa), `type` (`STUDENT \| LECTURER \| PUBLIC`), `status` (`ACTIVE \| LOCKED`) | Hồ sơ thư viện áp dụng hạn mức mượn (`BorrowingPolicyFactory`) và bậc phạt (`FineStrategyFactory`). |
| 3 | **Book** | `code` (`BK-*`) | `title`, `author`, `category`, `isbn`, `cover`, `status` (`AVAILABLE \| BORROWED \| MAINTENANCE`), `supplierId` | Tài liệu thư viện; kiểm soát chuyển trạng thái bằng `BookStateFactory`; chặn xóa khi đã có lịch sử lưu thông. |
| 4 | **Supplier** | `id` (`SUP-*`) | `name`, `contact`, `phone`, `email`, `bookCount`, `status` (`ACTIVE \| PAUSED`) | Đơn vị cung cấp tài liệu; xóa nhà cung cấp đặt `Book.supplierId = NULL` (`SetNull`). |
| 5 | **Loan** | `id` (`LN-*`) | `readerId`, `createdById`, `loanDate`, `dueDate`, `returnDate`, `renewCount`, `status` (`BORROWED \| OVERDUE \| RETURNED`) | Phiếu mượn quản lý vòng đời bởi `LoanStateFactory`; hỗ trợ hủy trong 10p, gia hạn tối đa 2 lần, in biên lai. |
| 6 | **LoanItem** | `id` (`Int`) | `loanId`, `bookCode` (unique pair), `returnedAt` | Thực thể nối chuẩn hóa N–N giữa `Loan` và `Book`, cho phép **trả từng cuốn riêng lẻ**. |
| 7 | **Fine** | `id` (`FN-*`) | `loanId`, `readerId`, `amount`, `reason`, `status` (`UNPAID \| PAID`), `paidAt` | Khoản phạt tự động sinh khi trả trễ/hư hỏng; cấm xóa phạt đã `PAID` để đảm bảo đối soát tài chính. |
| 8 | **Reservation** | `id` (`RS-*`) | `bookCode`, `readerId`, `status` (`PENDING \| NOTIFIED \| FULFILLED \| CANCELLED`) | Hàng chờ đặt trước; chặn gia hạn người đang mượn; chuyển thẳng thành phiếu mượn (`fulfill`). |
| 9 | **Notification** | `id` (`NT-*`) | `title`, `message`, `type` (`INFO \| SUCCESS \| WARNING \| ERROR`), `isRead` | Thông báo nội bộ & Email SMTP qua `NotificationDispatcherService`; quét nhắc hạn trả 3 ngày. |
| 10 | **AuditLog** | `id` (`AL-*`) | `action`, `details`, `actorName`, `actorEmail`, `userId`, `createdAt` | Nhật ký kiểm toán tự động ghi bởi Observer Pattern (`DomainEventListeners`), hỗ trợ xuất CSV. |

### 3.2. Áp Dụng 5 Nguyên Lý SOLID

| Nguyên lý | Cách hiện thực trong `backend/src/` |
| --- | --- |
| **S — Single Responsibility** | Tách biệt rõ Controller (HTTP/DTO), Service (điều phối transaction), Repository (truy vấn Prisma), [`enum-label.mapper.ts`](./backend/src/core/mappers/enum-label.mapper.ts) (ánh xạ nhãn tiếng Việt), và [`event-listeners.service.ts`](./backend/src/core/events/event-listeners.service.ts) (ghi log & thông báo). |
| **O — Open/Closed** | Mở rộng chính sách phạt, hạn mức mượn và kênh thông báo bằng cách thêm class triển khai `IFineCalculationStrategy`, `IBorrowingPolicyStrategy`, `INotificationChannelStrategy` mà không sửa code lõi. |
| **L — Liskov Substitution** | Mọi lớp chiến lược (`StudentFineStrategy`, `LecturerFineStrategy`, `PublicReaderFineStrategy`) và lớp trạng thái (`BorrowedLoanState`, `OverdueLoanState`, `ReturnedLoanState`) thay thế hoàn toàn interface cha mà không phá vỡ hợp đồng. |
| **I — Interface Segregation** | [`repository.interface.ts`](./backend/src/core/interfaces/repository.interface.ts) tách riêng `IReadRepository<T, ID>` và `IWriteRepository<T, ID, C, U>`. |
| **D — Dependency Inversion** | `BooksService` và `ReadersService` phụ thuộc vào abstraction token (`BOOK_REPOSITORY`, `READER_REPOSITORY`) inject qua NestJS DI Container thay vì phụ thuộc cứng vào `PrismaService`. |

### 3.3. Áp Dụng 5 Design Patterns & UML Class Diagram

| Pattern | Phân loại | Mã nguồn cài đặt | Ứng dụng thực tế |
| --- | --- | --- | --- |
| **Strategy** (×3) | Behavioral | [`fine-calculation.strategy.ts`](./backend/src/core/strategies/fine-calculation.strategy.ts), [`borrowing-policy.strategy.ts`](./backend/src/core/strategies/borrowing-policy.strategy.ts), [`notification-channel.strategy.ts`](./backend/src/core/strategies/notification-channel.strategy.ts) | Tính phạt theo hạng độc giả (SV 5k, GV 3k miễn 2 ngày, Tự do 8k + hư hỏng 50k); Hạn mức mượn (SV 5 cuốn/14d, GV 10 cuốn/30d, Tự do 3 cuốn/7d); Gửi thông báo đa kênh In-App & Email SMTP. |
| **State** (×2) | Behavioral | [`loan.state.ts`](./backend/src/core/states/loan.state.ts), [`book.state.ts`](./backend/src/core/states/book.state.ts) | Kiểm soát chuyển trạng thái hợp lệ cho Phiếu mượn (chặn gia hạn quá 2 lần / phiếu đã trả) và Sách (chặn mượn sách đang mượn/bảo trì). |
| **Factory** (×4) | Creational | [`domain-id.factory.ts`](./backend/src/core/factories/domain-id.factory.ts) + `FineStrategyFactory`, `BorrowingPolicyFactory`, `LoanStateFactory`, `BookStateFactory` | Sinh mã miền nhất quán (`BK-`, `RD-`, `LN-`, `FN-`, `RS-`, `LIB-YYYY-XXX`) và phân giải Strategy/State theo Enum. |
| **Observer** | Behavioral | [`domain-events.ts`](./backend/src/core/events/domain-events.ts), [`event-listeners.service.ts`](./backend/src/core/events/event-listeners.service.ts) | Tách rời việc ghi `AuditLog` và tạo `Notification` khỏi luồng nghiệp vụ qua `@nestjs/event-emitter`. |
| **Repository** | Enterprise | [`repository.interface.ts`](./backend/src/core/interfaces/repository.interface.ts), `books/repositories/`, `readers/repositories/` | Cô lập tầng truy cập dữ liệu Prisma, phục vụ DIP và Unit Test bằng mock repository. |

```mermaid
classDiagram
    class IFineCalculationStrategy {
        <<interface>>
        +dailyRate: number
        +graceDays: number
        +calculate(input) FineCalculationResult
    }
    class BaseFineStrategy {
        <<abstract>>
        +damageFeePerBook = 50000
    }
    class StudentFineStrategy { +dailyRate = 5000 }
    class LecturerFineStrategy { +dailyRate = 3000; +graceDays = 2 }
    class PublicReaderFineStrategy { +dailyRate = 8000 }
    class FineStrategyFactory { +getStrategy(type) IFineCalculationStrategy }

    IFineCalculationStrategy <|.. BaseFineStrategy
    BaseFineStrategy <|-- StudentFineStrategy
    BaseFineStrategy <|-- LecturerFineStrategy
    BaseFineStrategy <|-- PublicReaderFineStrategy
    FineStrategyFactory --> IFineCalculationStrategy

    class IBorrowingPolicyStrategy {
        <<interface>>
        +maxConcurrentBooks: number
        +defaultLoanDays: number
    }
    class BorrowingPolicyFactory { +getPolicy(type) IBorrowingPolicyStrategy }
    BorrowingPolicyFactory --> IBorrowingPolicyStrategy

    class ILoanState {
        <<interface>>
        +assertCanRenew(count) void
        +assertCanReturn() void
    }
    class LoanStateFactory { +getState(status) ILoanState }
    ILoanState <|.. BorrowedLoanState
    ILoanState <|.. OverdueLoanState
    ILoanState <|.. ReturnedLoanState
    LoanStateFactory --> ILoanState

    class IBookState {
        <<interface>>
        +assertCanBorrow(code) void
        +assertCanReserve(code) void
    }
    class BookStateFactory { +getState(status) IBookState }
    IBookState <|.. AvailableBookState
    IBookState <|.. BorrowedBookState
    IBookState <|.. MaintenanceBookState
    BookStateFactory --> IBookState

    class DomainIdFactory {
        +createId(prefix) string
        +createLibraryCardNumber(year) string
    }
    class DomainEventListeners {
        +handleAuditRecorded(payload)
        +handleNotificationCreated(payload)
    }
    class LoansService {
        +create(dto, user)
        +returnItems(id, dto, user)
        +update(id, dto, user)
    }
    LoansService --> FineStrategyFactory
    LoansService --> BorrowingPolicyFactory
    LoansService --> LoanStateFactory
    LoansService --> BookStateFactory
    LoansService --> DomainIdFactory
    LoansService ..> DomainEventListeners : emits DomainEvents
```

### 3.4. Sơ Đồ Use Case Tổng Quát

```mermaid
flowchart LR
    Admin(("Quản trị viên<br/>(ADMIN)"))
    Lib(("Thủ thư<br/>(LIBRARIAN)"))
    Student(("Sinh viên / Độc giả<br/>(STUDENT / READER)"))

    subgraph LMS["LMS Thư Viện Đại Học"]
        UC1["Đăng nhập, OTP Quên mật khẩu & Đổi mật khẩu"]
        UC2["Sinh viên tự đăng ký tài khoản & Cấp thẻ tự động"]
        UC3["Quản lý Người dùng RBAC (Lọc, Tạo, Khóa/Mở khóa)"]
        UC4["Quản lý Danh mục Sách & Nhà cung cấp"]
        UC5["Tra cứu, Lọc sách & Gợi ý học liệu cá nhân hóa"]
        UC6["Mượn / Trả từng cuốn / Gia hạn / In biên lai"]
        UC7["Đặt trước & Chuyển thành phiếu mượn (Fulfill)"]
        UC8["Tính phạt Strategy & Thu tiền phạt"]
        UC9["Báo cáo Biểu đồ, Xuất CSV/PDF & Audit Log"]
        UC10["Sao lưu & Khôi phục JSON (Backup/Restore)"]
    end

    Admin --> UC1 & UC3 & UC4 & UC6 & UC7 & UC8 & UC9 & UC10
    Lib --> UC1 & UC4 & UC5 & UC6 & UC7 & UC8 & UC9
    Student --> UC1 & UC2 & UC5 & UC6 & UC7
```

### 3.5. Sơ Đồ Trạng Thái (State Machine Diagrams)

```mermaid
stateDiagram-v2
    direction LR
    state "Vòng đời Sách (BookStatus)" as BookSM {
        [*] --> AVAILABLE
        AVAILABLE --> BORROWED : Mượn sách
        BORROWED --> AVAILABLE : Trả sách
        AVAILABLE --> MAINTENANCE : Bảo trì
        MAINTENANCE --> AVAILABLE : Hoàn tất bảo trì
    }
    state "Vòng đời Phiếu Mượn (LoanStatus)" as LoanSM {
        [*] --> BORROWED
        BORROWED --> BORROWED : Gia hạn (≤ 2 lần)
        BORROWED --> OVERDUE : Quá hạn trả
        BORROWED --> RETURNED : Trả hết sách
        OVERDUE --> RETURNED : Trả sách + Tính phạt
        RETURNED --> [*]
    }
```

### 3.6. Các Luồng Nghiệp Vụ & Sơ Đồ Tuần Tự (Workflows & Sequence Diagrams)

#### Workflow 1 — Sinh viên tự đăng ký tài khoản (`POST /api/auth/register`) & Cấp thẻ tự động
```mermaid
sequenceDiagram
    actor SV as Sinh viên (Next.js /register)
    participant AuthCtrl as AuthController
    participant AuthSvc as AuthService
    participant IdFac as DomainIdFactory
    participant DB as NeonDB ($transaction)
    participant Obs as DomainEventListeners

    SV->>AuthCtrl: POST /api/auth/register (name, email, password, phone, studentCode, faculty)
    AuthCtrl->>AuthSvc: registerStudent(dto)
    AuthSvc->>DB: Kiểm tra trùng email trên bảng users
    AuthSvc->>IdFac: createId('RD') & createLibraryCardNumber()
    AuthSvc->>DB: $transaction: tạo/liên kết Reader(STUDENT) + tạo User(role=STUDENT, readerId)
    DB-->>AuthSvc: User + Reader (LIB-2026-XXX)
    AuthSvc-->>Obs: emit(AUDIT_RECORDED) & emit(NOTIFICATION_CREATED)
    AuthSvc-->>SV: 201 Created (JWT accessToken + readerCard) → Chuyển thẳng vào /portal
```

#### Workflow 2 — Trả sách (Toàn phần / Từng cuốn) & Tự động tính phạt (`Strategy + State + Observer`)
```mermaid
sequenceDiagram
    actor Lib as Thủ thư (Next.js UI)
    participant Ctrl as LoansController
    participant Svc as LoansService
    participant State as LoanStateFactory
    participant Strat as FineStrategyFactory
    participant DB as NeonDB ($transaction)
    participant Obs as DomainEventListeners

    Lib->>Ctrl: POST /api/loans/:id/return-items (bookCodes[], damagedBooks)
    Ctrl->>Svc: returnItems(id, dto, user)
    Svc->>State: getState(loan.status).assertCanReturn()
    Svc->>Strat: getStrategy(reader.type).calculate(overdueDays, count, damagedBooks)
    Strat-->>Svc: FineCalculationResult (amount, reason)
    Svc->>DB: $transaction: cập nhật returnedAt, Book=AVAILABLE, đóng Loan nếu trả hết, tạo Fine nếu > 0
    Svc-->>Obs: emit(AUDIT_RECORDED) & cảnh báo hàng chờ Reservation (nếu có)
    Svc-->>Lib: 200 OK (Loan + generatedFine + reservationAlerts)
```

### 3.7. Sơ Đồ Cơ Sở Dữ Liệu (ERD — 3NF)

```mermaid
erDiagram
    USERS ||--o| READERS : "links_student_account"
    USERS ||--o{ LOANS : "creates"
    USERS ||--o{ AUDIT_LOGS : "performs"
    SUPPLIERS ||--o{ BOOKS : "supplies"
    READERS ||--o{ LOANS : "borrows"
    READERS ||--o{ FINES : "incurs"
    READERS ||--o{ RESERVATIONS : "makes"
    LOANS ||--|{ LOAN_ITEMS : "contains"
    BOOKS ||--o{ LOAN_ITEMS : "referenced_in"
    LOANS ||--o{ FINES : "generates"
    BOOKS ||--o{ RESERVATIONS : "reserved_for"
```

> Xem chi tiết đầy đủ thuộc tính từng bảng, lược đồ Class Diagram mở rộng và 4 Sequence Diagrams tại [`docs/OOAD_ARCHITECTURE.md`](./docs/OOAD_ARCHITECTURE.md).

---

## 4. Ảnh Chụp Giao Diện Hệ Thống (UI Screenshots)

Toàn bộ ảnh dưới đây được chụp trực tiếp từ ứng dụng **Next.js 15** đã biên dịch và **NestJS Swagger** ở độ phân giải `1440×900`.

### 4.1. Xác Thực, Đăng Ký Sinh Viên & Cổng Sinh Viên Tự Phục Vụ

| Đăng nhập thống nhất (`/login`) | Đăng ký tài khoản Sinh viên (`/register`) |
| :---: | :---: |
| ![Trang Đăng Nhập](./docs/images/01-login.png) | ![Trang Đăng Ký Sinh Viên](./docs/images/02-register-student.png) |

| Cổng Sinh Viên & Độc Giả (`/portal` — MSSV, Khoa, Tự gia hạn, Gợi ý học liệu) | Quản lý Người dùng & Phân quyền RBAC (`/users` — Admin / Thủ thư / Sinh viên) |
| :---: | :---: |
| ![Cổng Sinh Viên](./docs/images/11-student-portal.png) | ![Quản Lý Người Dùng RBAC](./docs/images/09-users-rbac.png) |

### 4.2. Nghiệp Vụ Quản Trị Kho Sách, Lưu Thông Mượn / Trả & Tính Phạt

| Bảng điều khiển tổng quan (`/dashboard`) | Quản lý Danh mục Sách (`/catalog`) |
| :---: | :---: |
| ![Dashboard Tổng Quan](./docs/images/03-dashboard.png) | ![Danh Mục Sách](./docs/images/04-catalog.png) |

| Lập phiếu mượn & Hạn mức Strategy (`/loans/create`) | Trả sách từng cuốn & Tính phạt tự động (`/loans/return`) |
| :---: | :---: |
| ![Lập Phiếu Mượn](./docs/images/05-loans-create.png) | ![Trả Sách Và Tính Phạt](./docs/images/06-loans-return.png) |

### 4.3. Tiền Phạt, Báo Cáo Biểu Đồ, Sao Lưu Hệ Thống & OpenAPI Swagger

| Quản lý Tiền phạt & Bộ tính thử Strategy (`/fines`) | Báo cáo Thống kê & Biểu đồ Chart.js (`/reports`) |
| :---: | :---: |
| ![Quản Lý Tiền Phạt](./docs/images/07-fines.png) | ![Báo Cáo Thống Kê](./docs/images/08-reports.png) |

| Sao lưu & Khôi phục dữ liệu JSON (`/system` — Admin) | Tài liệu REST API Swagger (`/api/docs`) |
| :---: | :---: |
| ![Sao Lưu Khôi Phục](./docs/images/10-system-backup.png) | ![Swagger API Docs](./docs/images/12-swagger-api.png) |

---

## 5. Bộ Tài Liệu Chuyên Sâu Bổ Sung Cho Giảng Viên

Toàn bộ tài liệu học thuật và kỹ thuật được tổ chức khoa học trong thư mục [`docs/`](./docs):

| Tài liệu | Nội dung chính |
| --- | --- |
| [`docs/OOAD_ARCHITECTURE.md`](./docs/OOAD_ARCHITECTURE.md) | Đặc tả kiến trúc phân lớp, mô hình 10 đối tượng, 5 SOLID, 5 Design Patterns, Class/State/ERD/Sequence Diagrams và bảng đối chiếu nâng cấp từ báo cáo gốc. |
| [`docs/USE_CASES_AND_WORKFLOWS.md`](./docs/USE_CASES_AND_WORKFLOWS.md) | Ma trận phân quyền RBAC 3 tầng, sơ đồ Use Case, đặc tả chi tiết 12 Use Cases (`UC-01`–`UC-12`) và sơ đồ Workflow đầu-cuối. |
| [`docs/API_SPECIFICATION.md`](./docs/API_SPECIFICATION.md) | Danh mục đầy đủ REST API của 13 NestJS modules kèm Guard/Role yêu cầu và bảng ánh xạ mã lỗi `PrismaExceptionFilter`. |
| [`docs/adr/`](./docs/adr/0001-ooad-core-patterns-nestjs.md) | 3 Architecture Decision Records: [ADR-0001 (Core OOAD Patterns)](./docs/adr/0001-ooad-core-patterns-nestjs.md), [ADR-0002 (Stateless JWT, RBAC & Vercel `sin1`)](./docs/adr/0002-stateless-jwt-rbac-vercel-sin1.md), [ADR-0003 (3NF NeonDB & ACID `$transaction`)](./docs/adr/0003-prisma-transactions-neondb-schema.md). |
| [`docs/qa/test-report.md`](./docs/qa/test-report.md) | Báo cáo kiểm thử tự động Jest (9 suites / 28 tests), kết quả build Next.js 28 routes và ma trận kiểm thử UAT. |
| [`docs/guides/deployment-and-demo-guide.md`](./docs/guides/deployment-and-demo-guide.md) | Hướng dẫn cài đặt local, đẩy schema/seed NeonDB, deploy Dual Vercel (`sin1`) và kịch bản chấm demo 5 phút cho giảng viên. |

---

## 6. Kết Quả Kiểm Thử Tự Động & Biên Dịch

- **Backend Jest (`cd backend; npm test`)**: **9/9 test suites — 28/28 tests PASS** (`fine-calculation.strategy`, `borrowing-policy.strategy`, `book.state`, `loan.state`, `domain-id.factory`, `auth.service`, `users.service`, `books.service`, `fines.service`).
- **Backend Build (`cd backend; npm run build`)**: `prisma generate && nest build` PASS (0 lỗi TypeScript).
- **Frontend Build (`cd frontend; npm run build`)**: **28/28 App Router routes** biên dịch sạch (shared First Load JS `103 kB`).

---

## 7. Hướng Dẫn Cài Đặt Local, Deploy Vercel & Tài Khoản Demo

### Chạy nhanh Local (Windows PowerShell)
```powershell
# 1. Cài đặt & đẩy schema + dữ liệu mẫu lên NeonDB (sau khi cấu hình backend/.env)
cd backend; npm install; npm run prisma:push; npm run prisma:seed; npm run start:dev

# 2. Chạy Frontend ở terminal thứ hai (cấu hình NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api)
cd frontend; npm install; npm run dev
```

> Xem hướng dẫn đầy đủ từng bước Deploy trên **Vercel Web (`sin1`)** và **Kịch bản Demo chấm đồ án** tại [`docs/guides/deployment-and-demo-guide.md`](./docs/guides/deployment-and-demo-guide.md).

### Tài Khoản Demo Mẫu (sau khi chạy `npm run prisma:seed`)

| Vai trò | Cổng đăng nhập | Thông tin đăng nhập | Ghi chú |
| --- | --- | --- | --- |
| **Quản trị viên (`ADMIN`)** | `/login` (Email + Mật khẩu) | `admin@library.vn` / `admin123` | Toàn quyền: Quản lý Người dùng (`/users`), Backup/Restore (`/system`), Báo cáo |
| **Thủ thư (`LIBRARIAN`)** | `/login` (Email + Mật khẩu) | `librarian@library.vn` / `123456` | Mượn/Trả/Gia hạn, Kho sách, Đặt trước, Tiền phạt, Báo cáo |
| **Sinh viên (`STUDENT`)** | `/login` (Email + Mật khẩu) | `bac@gmail.com` / `123456` | Vào thẳng `/portal` (MSSV `22110346`, Thẻ `LIB-2026-346`, đổi mật khẩu, tự gia hạn) |
| **Sinh viên tự đăng ký mới** | `/register` | Tự điền Form (Họ tên, MSSV, Khoa, Email, Mật khẩu) | Tự động cấp thẻ `LIB-2026-XXX` và đăng nhập ngay vào `/portal` |
| **Giảng viên (Tra cứu thẻ)** | `/login` (Tab Tra cứu nhanh bằng Thẻ) | `phung@gmail.com` / `LIB-2026-575` | Hạn mức Giảng viên: 10 cuốn / 30 ngày, miễn 2 ngày ân hạn phạt |
