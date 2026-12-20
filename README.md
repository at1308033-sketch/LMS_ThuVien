# LMS Thư Viện: Thiết kế và Xây dựng Hệ thống Quản lý Thư viện Hướng Đối Tượng

![Next.js](https://img.shields.io/badge/Frontend-Next.js%2015%20%7C%20React%2019-000000?style=flat-square&logo=nextdotjs)
![NestJS](https://img.shields.io/badge/Backend-NestJS%2011%20%7C%20TypeScript%205.8-E0234E?style=flat-square&logo=nestjs)
![Prisma](https://img.shields.io/badge/ORM-Prisma%206%20%7C%20NeonDB%20PostgreSQL-2D3748?style=flat-square&logo=prisma)
![Vercel](https://img.shields.io/badge/Deploy-Vercel%20(sin1%20Singapore)-000000?style=flat-square&logo=vercel)
![Jest](https://img.shields.io/badge/Unit%20Tests-9%2F9%20Suites%20%7C%2024%2F24%20PASS-16A34A?style=flat-square&logo=jest)

Đồ án môn Thiết kế Hệ thống Hướng Đối Tượng (HCMUTE). Hệ thống quản lý thư viện thuần phần mềm (không tích hợp đầu đọc mã vạch hay RFID phần cứng), cài đặt 5 nguyên lý SOLID, 5 Design Patterns, phân quyền 3 tầng (`ADMIN`, `LIBRARIAN`, `READER`) và triển khai trên Vercel (`sin1`) cùng NeonDB PostgreSQL.

## Mục lục

1. [Tổng quan và phạm vi hệ thống](#1-tổng-quan-và-phạm-vi-hệ-thống)
2. [Kiến trúc phân lớp (Layered Architecture)](#2-kiến-trúc-phân-lớp-layered-architecture)
3. [Thiết kế hướng đối tượng (OOAD)](#3-thiết-kế-hướng-đối-tượng-ooad)
   - [3.1. Mô hình 10 đối tượng miền](#31-mô-hình-10-đối-tượng-miền)
   - [3.2. Áp dụng 5 nguyên lý SOLID](#32-áp-dụng-5-nguyên-lý-solid)
   - [3.3. Áp dụng 5 Design Patterns và UML Class Diagram](#33-áp-dụng-5-design-patterns-và-uml-class-diagram)
   - [3.4. Sơ đồ Use Case tổng quát](#34-sơ-đồ-use-case-tổng-quát)
   - [3.5. Sơ đồ máy trạng thái (State Machine Diagrams)](#35-sơ-đồ-máy-trạng-thái-state-machine-diagrams)
   - [3.6. Các luồng nghiệp vụ và sơ đồ tuần tự](#36-các-luồng-nghiệp-vụ-và-sơ-đồ-tuần-tự)
   - [3.7. Sơ đồ cơ sở dữ liệu (ERD 3NF)](#37-sơ-đồ-cơ-sở-dữ-liệu-erd-3nf)
4. [Ảnh chụp giao diện hệ thống](#4-ảnh-chụp-giao-diện-hệ-thống)
5. [Tài liệu thiết kế và kiểm thử bổ sung](#5-tài-liệu-thiết-kế-và-kiểm-thử-bổ-sung)
6. [Kết quả kiểm thử tự động và biên dịch](#6-kết-quả-kiểm-thử-tự-động-và-biên-dịch)
7. [Cài đặt local, deploy Vercel và tài khoản demo](#7-cài-đặt-local-deploy-vercel-và-tài-khoản-demo)

## 1. Tổng quan và phạm vi hệ thống

LMS Thư Viện tách biệt giao diện Next.js 15 (`frontend/`), REST API NestJS 11 (`backend/`) và cơ sở dữ liệu quan hệ NeonDB PostgreSQL (10 bảng chuẩn hóa 3NF). Hệ thống phục vụ 2 phân hệ:

- Cổng quản trị (`ADMIN` và `LIBRARIAN`): đăng nhập JWT có khóa 15 phút sau 5 lần sai (`429`), quên mật khẩu qua OTP 6 số, quản lý nhân sự (`ADMIN` only), quản lý sách và nhà cung cấp, quản lý bạn đọc 3 nhóm (`Sinh viên`, `Giảng viên`, `Độc giả tự do`), lập phiếu mượn kiểm tra hạn mức và trạng thái sách, hủy phiếu trong 10 phút đầu, trả lẻ từng cuốn hoặc trả cả phiếu, gia hạn tối đa 2 lần, in biên lai `@media print`, quản lý đặt trước và chuyển thành phiếu mượn (`fulfill`), tính phạt theo hạng độc giả, nhắc hạn trả trước 3 ngày, xem báo cáo 3 biểu đồ Chart.js (xuất CSV/PDF), xem nhật ký Audit Log và sao lưu/khôi phục JSON (`/system`).
- Cổng độc giả (`READER` tại `/portal`): đăng nhập bằng Email và Số thẻ thư viện `LIB-YYYY-XXX`, tra cứu sách kèm ngày dự kiến trả, xem gợi ý tài liệu theo thể loại và tác giả đã mượn, tự đặt trước, tự gia hạn trực tuyến và theo dõi tiền phạt.

## 2. Kiến trúc phân lớp (Layered Architecture)

```mermaid
flowchart TB
    subgraph FE["Presentation Layer - Next.js 15 App Router (27 Routes, Vercel sin1)"]
        UI["Cổng Quản trị (Admin / Thủ thư) & Cổng Độc Giả (/portal)"]
        AUTHCTX["AuthContext (JWT & RBAC Navigation)"]
        AXIOS["Centralized Axios Client (frontend/src/services/api.ts)"]
        UI --> AUTHCTX --> AXIOS
    end

    subgraph PIPE["Security & Validation Layer - NestJS 11"]
        GUARD["JwtAuthGuard (Stateless) + RolesGuard (@Roles)"]
        DTO["Global ValidationPipe (class-validator)"]
        EXC["PrismaExceptionFilter (P2002 / P2025 / P2003)"]
    end

    subgraph MOD["Application Layer - 13 Feature Modules"]
        CTRL["Thin Controllers (REST + Swagger /api/docs)"]
        SVC["Domain Services (ACID $transaction Orchestration)"]
        CTRL --> SVC
    end

    subgraph CORE["OOAD Domain Core - backend/src/core/"]
        PAT["Strategy (x3) • State (x2) • Factory (x5) • Observer • Repository"]
    end

    subgraph DB["Persistence Layer - NeonDB PostgreSQL (Singapore)"]
        PRISMA["Prisma ORM 6 (10 Normalized Tables, 9 Enums)"]
    end

    AXIOS -->|HTTPS JSON + Bearer JWT| GUARD --> DTO --> CTRL
    SVC --> PAT
    SVC --> PRISMA
    PAT -.->|Domain Events & Repositories| PRISMA
    CTRL -.-> EXC
```

| Thư mục | Công nghệ | Trách nhiệm |
| --- | --- | --- |
| [`backend/`](./backend) | NestJS 11, Prisma 6, NeonDB PostgreSQL, Passport JWT, EventEmitter2, Swagger, Jest 29 | REST API phân lớp hướng đối tượng gồm 13 feature modules, thư mục `src/core/` chứa 5 Design Patterns và entrypoint Vercel Serverless (`api/index.js`). |
| [`frontend/`](./frontend) | Next.js 15 (App Router), React 19, TypeScript 5.8, Tailwind CSS 3.4, Chart.js, Axios | 27 trang giao diện (quản trị và Cổng Độc Giả) cùng 25 ảnh bìa sách tại `public/covers/`. |
| [`docs/`](./docs) | Markdown, Mermaid UML, PNG | Đặc tả OOAD, Use Cases, REST API, 3 ADR, báo cáo QA và 12 ảnh chụp giao diện. |

## 3. Thiết kế hướng đối tượng (OOAD)

### 3.1. Mô hình 10 đối tượng miền

Hệ thống tổ chức theo mô hình Boundary, Control và Entity (BCE) với 10 thực thể miền trên NeonDB PostgreSQL:

| # | Thực thể | Khóa chính | Thuộc tính và trạng thái chính | Luật nghiệp vụ |
| :-: | --- | --- | --- | --- |
| 1 | `User` | `id` (`Int`) | `email`, `passwordHash`, `role` (`ADMIN`, `LIBRARIAN`) | Tài khoản nhân sự; khóa 15p sau 5 lần sai (`429`), hỗ trợ OTP quên mật khẩu; chặn tự xóa và chặn xóa hoặc hạ quyền Admin cuối cùng. |
| 2 | `Reader` | `id` (`RD-*`) | `card` (`LIB-YYYY-XXX`), `email`, `phone`, `type` (`STUDENT`, `LECTURER`, `PUBLIC`), `status` (`ACTIVE`, `LOCKED`) | Hồ sơ 3 nhóm độc giả; áp dụng hạn mức mượn (`BorrowingPolicyFactory`) và bậc phạt (`FineStrategyFactory`); đăng nhập `/portal` bằng Email + Số thẻ. |
| 3 | `Book` | `code` (`BK-*`) | `title`, `author`, `category`, `isbn`, `cover`, `status` (`AVAILABLE`, `BORROWED`, `MAINTENANCE`), `supplierId` | Tài liệu thư viện; kiểm soát chuyển trạng thái bằng `BookStateFactory`; chặn xóa khi đang mượn hoặc đã có lịch sử lưu thông. |
| 4 | `Supplier` | `id` (`SUP-*`) | `name`, `contact`, `phone`, `email`, `bookCount`, `status` (`ACTIVE`, `PAUSED`) | Đơn vị cung cấp sách; khi xóa, cột `Book.supplierId` chuyển về `NULL` (`SetNull`). |
| 5 | `Loan` | `id` (`LN-*`) | `readerId`, `createdById`, `loanDate`, `dueDate`, `returnDate`, `renewCount`, `status` (`BORROWED`, `OVERDUE`, `RETURNED`) | Phiếu mượn quản lý vòng đời bởi `LoanStateFactory`; hủy phiếu trong 10p đầu, gia hạn tối đa 2 lần, in biên lai `@media print`. |
| 6 | `LoanItem` | `id` (`Int`) | `loanId`, `bookCode` (unique pair), `returnedAt` | Thực thể nối N-N giữa `Loan` và `Book` để theo dõi và trả lẻ từng cuốn sách. |
| 7 | `Fine` | `id` (`FN-*`) | `loanId`, `readerId`, `amount`, `reason`, `status` (`UNPAID`, `PAID`), `paidAt` | Khoản phạt sinh khi trả trễ hoặc hư hỏng; chặn xóa khoản phạt đã `PAID` để giữ đối soát tài chính. |
| 8 | `Reservation` | `id` (`RS-*`) | `bookCode`, `readerId`, `status` (`PENDING`, `NOTIFIED`, `FULFILLED`, `CANCELLED`) | Hàng chờ đặt trước; chặn gia hạn của người đang mượn sách đó; chuyển thẳng thành phiếu mượn (`fulfill`). |
| 9 | `Notification` | `id` (`NT-*`) | `title`, `message`, `type` (`INFO`, `SUCCESS`, `WARNING`, `ERROR`), `isRead` | Thông báo nội bộ và Email SMTP qua `NotificationDispatcherService`; quét nhắc hạn trả sách trước 3 ngày. |
| 10 | `AuditLog` | `id` (`AL-*`) | `action`, `details`, `actorName`, `actorEmail`, `userId`, `createdAt` | Nhật ký thao tác tự động ghi bởi `DomainEventListeners` (Observer Pattern), hỗ trợ lọc và xuất CSV. |

### 3.2. Áp dụng 5 nguyên lý SOLID

| Nguyên lý | Hiện thực trong `backend/src/` |
| --- | --- |
| Single Responsibility Principle (SRP) | Tách biệt Controller (HTTP/DTO), Service (điều phối transaction), Repository (truy vấn Prisma), [`enum-label.mapper.ts`](./backend/src/core/mappers/enum-label.mapper.ts) (ánh xạ Enum với nhãn tiếng Việt) và [`event-listeners.service.ts`](./backend/src/core/events/event-listeners.service.ts) (ghi log và thông báo). |
| Open/Closed Principle (OCP) | Mở rộng chính sách phạt, hạn mức mượn và kênh thông báo bằng cách thêm class triển khai `IFineCalculationStrategy`, `IBorrowingPolicyStrategy`, `INotificationChannelStrategy` mà không sửa code gọi xử lý trong Service. |
| Liskov Substitution Principle (LSP) | Mọi lớp con (`StudentFineStrategy`, `LecturerFineStrategy`, `PublicReaderFineStrategy`; `BorrowedLoanState`, `OverdueLoanState`, `ReturnedLoanState`) giữ nguyên hợp đồng của interface cha để Service dùng thay thế lẫn nhau. |
| Interface Segregation Principle (ISP) | [`repository.interface.ts`](./backend/src/core/interfaces/repository.interface.ts) tách `IReadRepository<T, ID>` khỏi `IWriteRepository<T, ID, C, U>`. |
| Dependency Inversion Principle (DIP) | `BooksService` và `ReadersService` inject abstraction (`BOOK_REPOSITORY`, `READER_REPOSITORY`) qua NestJS DI thay vì phụ thuộc cứng vào `PrismaService`. |

### 3.3. Áp dụng 5 Design Patterns và UML Class Diagram

| Pattern | Phân loại | Mã nguồn cài đặt | Bài toán giải quyết |
| --- | --- | --- | --- |
| Strategy (3 họ) | Behavioral | [`fine-calculation.strategy.ts`](./backend/src/core/strategies/fine-calculation.strategy.ts), [`borrowing-policy.strategy.ts`](./backend/src/core/strategies/borrowing-policy.strategy.ts), [`notification-channel.strategy.ts`](./backend/src/core/strategies/notification-channel.strategy.ts) | Tính phạt theo hạng độc giả (SV 5.000đ/ngày, GV 3.000đ/ngày miễn 2 ngày, Tự do 8.000đ/ngày, hư hỏng 50.000đ/cuốn); hạn mức mượn (SV 5 cuốn/14d, GV 10 cuốn/30d, Tự do 3 cuốn/7d); gửi thông báo qua In-App và Email SMTP. |
| State (2 máy) | Behavioral | [`loan.state.ts`](./backend/src/core/states/loan.state.ts), [`book.state.ts`](./backend/src/core/states/book.state.ts) | Kiểm soát chuyển trạng thái hợp lệ cho Phiếu mượn (chặn gia hạn quá 2 lần hoặc sửa phiếu đã trả) và Sách (chặn mượn sách đang mượn hoặc bảo trì). |
| Factory (5 Factory) | Creational | [`domain-id.factory.ts`](./backend/src/core/factories/domain-id.factory.ts), `FineStrategyFactory`, `BorrowingPolicyFactory`, `LoanStateFactory`, `BookStateFactory` | Sinh mã miền nhất quán (`BK-`, `RD-`, `LN-`, `FN-`, `RS-`, `LIB-YYYY-XXX`) và trả về đúng Strategy hoặc State theo Enum. |
| Observer | Behavioral | [`domain-events.ts`](./backend/src/core/events/domain-events.ts), [`event-listeners.service.ts`](./backend/src/core/events/event-listeners.service.ts) | Tách việc ghi `AuditLog` và tạo `Notification` khỏi luồng nghiệp vụ qua `@nestjs/event-emitter`. |
| Repository | Enterprise | [`repository.interface.ts`](./backend/src/core/interfaces/repository.interface.ts), `books/repositories/`, `readers/repositories/` | Che tầng truy vấn Prisma để giữ DIP và chạy Unit Test với mock repository. |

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

### 3.4. Sơ đồ Use Case tổng quát

```mermaid
flowchart LR
    Admin(("Quản trị viên<br/>(ADMIN)"))
    Lib(("Thủ thư<br/>(LIBRARIAN)"))
    Reader(("Độc giả<br/>(SV / GV / Tự do)"))

    subgraph LMS["LMS Thư Viện"]
        UC1["Đăng nhập JWT, Brute-force Lock & OTP Quên mật khẩu"]
        UC2["Quản lý Nhân sự & Phân quyền RBAC (/users)"]
        UC3["Quản lý Danh mục Sách & Nhà cung cấp"]
        UC4["Quản lý Độc giả & Thẻ thư viện (SV / GV / Tự do)"]
        UC5["Tra cứu sách & Gợi ý tài liệu cá nhân hóa"]
        UC6["Mượn / Trả từng cuốn / Gia hạn / In biên lai"]
        UC7["Đặt trước & Chuyển thành phiếu mượn (Fulfill)"]
        UC8["Tính phạt Strategy, Thu phạt & Nhắc hạn 3 ngày"]
        UC9["Báo cáo Biểu đồ, Xuất CSV/PDF & Audit Log"]
        UC10["Sao lưu & Khôi phục JSON (Backup/Restore)"]
    end

    Admin --> UC1 & UC2 & UC3 & UC4 & UC6 & UC7 & UC8 & UC9 & UC10
    Lib --> UC1 & UC3 & UC4 & UC5 & UC6 & UC7 & UC8 & UC9
    Reader --> UC1 & UC5 & UC6 & UC7
```

### 3.5. Sơ đồ máy trạng thái (State Machine Diagrams)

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
        BORROWED --> BORROWED : Gia hạn (<= 2 lần)
        BORROWED --> OVERDUE : Quá hạn trả
        BORROWED --> RETURNED : Trả hết sách
        OVERDUE --> RETURNED : Trả sách + Tính phạt
        RETURNED --> [*]
    }
```

### 3.6. Các luồng nghiệp vụ và sơ đồ tuần tự

#### Luồng 1: Lập phiếu mượn (`BorrowingPolicyFactory`, `BookStateFactory`, `$transaction`)
```mermaid
sequenceDiagram
    actor Lib as Thủ thư (Next.js UI)
    participant Ctrl as LoansController
    participant Svc as LoansService
    participant Policy as BorrowingPolicyFactory
    participant BookState as BookStateFactory
    participant DB as NeonDB ($transaction)
    participant Obs as DomainEventListeners

    Lib->>Ctrl: POST /api/loans (readerId, bookCodes[], dueDate?)
    Ctrl->>Svc: create(dto, user)
    Svc->>DB: Kiểm tra thẻ ACTIVE & không nợ phạt UNPAID
    Svc->>Policy: getPolicy(reader.type) -> kiểm tra hạn mức đồng thời
    loop Với mỗi cuốn sách
        Svc->>BookState: getState(book.status).assertCanBorrow(code)
    end
    Svc->>DB: $transaction: tạo Loan + LoanItems, cập nhật Books = BORROWED
    Svc-->>Obs: emit(AUDIT_RECORDED) & emit(NOTIFICATION_CREATED)
    Svc-->>Lib: 201 Created (Phiếu mượn mới)
```

#### Luồng 2: Trả sách từng cuốn / toàn phần và tự tính phạt (`LoanState` + `FineStrategy`)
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

### 3.7. Sơ đồ cơ sở dữ liệu (ERD 3NF)

```mermaid
erDiagram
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

Chi tiết thuộc tính 10 bảng, sơ đồ Class Diagram mở rộng và 4 Sequence Diagrams đầy đủ nằm trong [`docs/OOAD_ARCHITECTURE.md`](./docs/OOAD_ARCHITECTURE.md).

## 4. Ảnh chụp giao diện hệ thống

Các ảnh dưới đây chụp ở độ phân giải `1440x900` từ bản build Next.js 15 và NestJS Swagger hiện tại.

### 4.1. Đăng nhập, tổng quan, danh mục sách và độc giả

| Đăng nhập 2 phân hệ (`/login`) | Bảng điều khiển (`/dashboard`) |
| :---: | :---: |
| ![Trang Đăng Nhập](./docs/images/01-login.png) | ![Dashboard Tổng Quan](./docs/images/02-dashboard.png) |

| Quản lý danh mục sách (`/catalog`) | Quản lý độc giả (`/readers`) |
| :---: | :---: |
| ![Danh Mục Sách](./docs/images/03-catalog.png) | ![Quản Lý Độc Giả](./docs/images/04-readers.png) |

### 4.2. Lưu thông mượn, trả từng cuốn, tiền phạt và đặt trước

| Lập phiếu mượn (`/loans/create`) | Trả sách và tính phạt (`/loans/return`) |
| :---: | :---: |
| ![Lập Phiếu Mượn](./docs/images/05-loans-create.png) | ![Trả Sách Và Tính Phạt](./docs/images/06-loans-return.png) |

| Quản lý tiền phạt (`/fines`) | Hàng chờ đặt trước (`/reservations`) |
| :---: | :---: |
| ![Quản Lý Tiền Phạt](./docs/images/07-fines.png) | ![Quản Lý Đặt Trước](./docs/images/08-reservations.png) |

### 4.3. Báo cáo, Cổng độc giả, sao lưu dữ liệu và Swagger API

| Báo cáo tổng hợp (`/reports`) | Cổng độc giả (`/portal`) |
| :---: | :---: |
| ![Báo Cáo Thống Kê](./docs/images/09-reports.png) | ![Cổng Độc Giả](./docs/images/10-portal.png) |

| Sao lưu và khôi phục (`/system`) | Swagger OpenAPI (`/api/docs`) |
| :---: | :---: |
| ![Sao Lưu Khôi Phục](./docs/images/11-system-backup.png) | ![Swagger API Docs](./docs/images/12-swagger-api.png) |

## 5. Tài liệu thiết kế và kiểm thử bổ sung

Các tài liệu đi kèm được lưu trong thư mục [`docs/`](./docs):

| Tài liệu | Nội dung |
| --- | --- |
| [`docs/OOAD_ARCHITECTURE.md`](./docs/OOAD_ARCHITECTURE.md) | Kiến trúc phân lớp, mô hình 10 đối tượng BCE, 5 SOLID, 5 Design Patterns, Class/State/ERD/4 Sequence Diagrams và bảng đối chiếu từ `BaoCaoDoAn_HeTHongThuVien.docx`. |
| [`docs/USE_CASES_AND_WORKFLOWS.md`](./docs/USE_CASES_AND_WORKFLOWS.md) | Ma trận phân quyền RBAC 3 tầng, sơ đồ Use Case, đặc tả 11 Use Cases (`UC-01` đến `UC-11`) và 2 sơ đồ luồng nghiệp vụ. |
| [`docs/API_SPECIFICATION.md`](./docs/API_SPECIFICATION.md) | Danh mục REST API của 13 NestJS modules kèm Guard/Role yêu cầu và bảng mã lỗi `PrismaExceptionFilter`. |
| [`docs/adr/`](./docs/adr/0001-ooad-core-patterns-nestjs.md) | 3 Architecture Decision Records: [ADR-0001](./docs/adr/0001-ooad-core-patterns-nestjs.md), [ADR-0002](./docs/adr/0002-stateless-jwt-rbac-vercel-sin1.md) và [ADR-0003](./docs/adr/0003-prisma-transactions-neondb-schema.md). |
| [`docs/qa/test-report.md`](./docs/qa/test-report.md) | Báo cáo Jest (9 suites, 24 tests), kết quả build Next.js 27 routes và bảng UAT. |
| [`docs/guides/deployment-and-demo-guide.md`](./docs/guides/deployment-and-demo-guide.md) | Hướng dẫn cài đặt local, seed NeonDB, deploy Dual Vercel (`sin1`) và kịch bản demo 5 phút. |

## 6. Kết quả kiểm thử tự động và biên dịch

- Backend Jest (`cd backend; npm test`): 9/9 test suites, 24/24 tests pass (`fine-calculation.strategy`, `borrowing-policy.strategy`, `book.state`, `loan.state`, `domain-id.factory`, `auth.service`, `users.service`, `books.service`, `fines.service`).
- Backend Build (`cd backend; npm run build`): `prisma generate` và `nest build` thành công, không có lỗi TypeScript.
- Frontend Build (`cd frontend; npm run build`): 27/27 App Router routes biên dịch thành công (First Load JS dùng chung `103 kB`).

## 7. Cài đặt local, deploy Vercel và tài khoản demo

### Chạy local (Windows PowerShell)
```powershell
# 1. Cài đặt, đẩy schema và nạp dữ liệu mẫu lên NeonDB (sau khi điền backend/.env)
cd backend; npm install; npm run prisma:push; npm run prisma:seed; npm run start:dev

# 2. Chạy Frontend ở terminal thứ hai (cấu hình NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api)
cd frontend; npm install; npm run dev
```

Hướng dẫn đầy đủ cho môi trường Vercel Web (`sin1`) và kịch bản chấm demo xem tại [`docs/guides/deployment-and-demo-guide.md`](./docs/guides/deployment-and-demo-guide.md).

### Tài khoản demo mẫu (sau khi chạy `npm run prisma:seed`)

| Vai trò | Cổng đăng nhập | Thông tin đăng nhập | Ghi chú |
| --- | --- | --- | --- |
| Quản trị viên (`ADMIN`) | `/login` (Nhân viên / Admin) | `admin@library.vn` / `admin123` | Toàn quyền: Quản lý nhân sự (`/users`), Sao lưu (`/system`), Báo cáo |
| Thủ thư (`LIBRARIAN`) | `/login` (Nhân viên / Admin) | `librarian@library.vn` / `123456` | Mượn/Trả/Gia hạn, Kho sách, Độc giả, Đặt trước, Tiền phạt, Báo cáo |
| Độc giả Sinh viên (`READER`) | `/login` (Cổng Độc Giả) | `bac@gmail.com` / `LIB-2026-346` | Hạn mức 5 cuốn / 14 ngày; đặt trước, tự gia hạn và xem gợi ý sách tại `/portal` |
| Độc giả Giảng viên (`READER`) | `/login` (Cổng Độc Giả) | `phung@gmail.com` / `LIB-2026-575` | Hạn mức 10 cuốn / 30 ngày; miễn 2 ngày ân hạn phạt quá hạn |
