# Đặc Tả Kiến Trúc & Thiết Kế Hệ Thống Hướng Đối Tượng (OOAD) — LMS Thư Viện

Tài liệu kỹ thuật chính thức mô tả kiến trúc phân lớp, mô hình đối tượng (BCE), nguyên lý **SOLID**, **5 Design Patterns (GoF & Enterprise)**, hệ thống sơ đồ **UML (Component, Class, State, Sequence)** và lược đồ **ERD (3NF)** cho đồ án môn **Thiết kế Hệ thống Hướng Đối Tượng**.

---

## 1. Tổng Quan Kiến Trúc Phân Lớp (Layered OOAD Architecture)

Hệ thống **LMS Thư Viện** áp dụng kiến trúc **Client–Server tách biệt hoàn toàn (Decoupled Next.js App Router + Stateless NestJS REST API)** theo mô hình phân lớp hướng đối tượng, triển khai trên **Vercel (`sin1` — Singapore)** kết nối trực tiếp tới **NeonDB PostgreSQL (Singapore)**.

```mermaid
flowchart TB
    subgraph Client["Presentation Layer — Next.js 15 App Router (27 Routes, Vercel sin1)"]
        UI["Cổng Quản trị (Admin / Thủ thư) & Cổng Độc Giả (/portal)"]
        CTX["AuthContext (JWT & RBAC Session)"]
        API["Axios Centralized Client (frontend/src/services/api.ts)"]
        UI --> CTX
        UI --> API
        CTX --> API
    end

    subgraph Security["Cross-Cutting Layer — NestJS 11 Pipeline"]
        JWT["JwtAuthGuard (Passport Stateless JWT)"]
        RBAC["RolesGuard (@Roles: ADMIN / LIBRARIAN / READER)"]
        VAL["Global ValidationPipe (class-validator DTO)"]
        FLT["Global PrismaExceptionFilter (P2002 / P2025 / P2003)"]
    end

    subgraph App["Application Layer — 13 Feature Modules"]
        CTRL["Thin Controllers (Routing, Swagger /api/docs, Guards)"]
        SVC["Domain Services (ACID $transaction Orchestration)"]
        CTRL --> SVC
    end

    subgraph Core["OOAD Domain Core — backend/src/core/"]
        STR["Strategy Pattern (Fine / BorrowingPolicy / NotificationChannel)"]
        STA["State Pattern (LoanState / BookState)"]
        FAC["Factory Pattern (DomainIdFactory & Pattern Factories)"]
        OBS["Observer Pattern (EventEmitter2 + DomainEventListeners)"]
        REP["Repository Abstractions (IReadRepository / IWriteRepository)"]
    end

    subgraph Data["Persistence Layer — NeonDB PostgreSQL (Singapore)"]
        PRISMA["Prisma ORM 6 ($transaction ACID)"]
        DB[("NeonDB PostgreSQL — 10 Normalized Tables, 9 Enums")]
        PRISMA --> DB
    end

    API -->|HTTPS JSON + Bearer JWT| JWT
    JWT --> RBAC --> VAL --> CTRL
    SVC --> STR
    SVC --> STA
    SVC --> FAC
    SVC --> OBS
    SVC --> REP
    REP --> PRISMA
    SVC --> PRISMA
    OBS -.->|Async AuditLog & Notification| PRISMA
    CTRL -.->|Mapped HTTP Errors| FLT
```

| Tầng kiến trúc | Công nghệ chính | Trách nhiệm cốt lõi |
| --- | --- | --- |
| **Presentation** | Next.js 15 (App Router), React 19, TypeScript 5.8, Tailwind CSS 3.4, Chart.js | 27 routes quản trị & Cổng Độc Giả (`/portal`), biểu đồ thống kê, phân quyền hiển thị qua `AuthContext`. |
| **API & Cross-Cutting** | NestJS 11, Passport JWT, `class-validator`, Swagger (`/api/docs`) | Xác thực JWT không trạng thái, kiểm soát phân quyền 3 lớp RBAC, chuẩn hóa DTO & lọc ngoại lệ Prisma. |
| **Domain Core (OOAD)** | TypeScript OOP (`backend/src/core/`) + `@nestjs/event-emitter` | Đóng gói toàn bộ luật nghiệp vụ biến thiên bằng Strategy, State, Factory, Observer và Repository. |
| **Persistence** | Prisma ORM 6 + NeonDB Serverless PostgreSQL (Singapore) | Lưu trữ quan hệ chuẩn hóa 3NF (10 bảng, 9 Enum, khóa ngoại & chỉ mục), giao dịch nguyên tử `$transaction`. |

---

## 2. Mô Hình Hóa Đối Tượng Hệ Thống (Domain Object Model — BCE)

Theo phương pháp phân tích hướng đối tượng (**BCE — Boundary / Control / Entity**):
- **Boundary Objects**: 13 NestJS Controllers (`backend/src/modules/*/*.controller.ts`) và 27 trang Next.js App Router (`frontend/src/app/**/page.tsx`).
- **Control Objects**: Các Domain Services (`*.service.ts`) phối hợp cùng các lớp hành vi trong `backend/src/core/` (Strategies, States, Factories, Event Listeners).
- **Entity Objects**: 10 thực thể miền chuẩn hóa trong `backend/prisma/schema.prisma`:

| # | Thực thể (Entity) | Khóa chính | Trạng thái / Phân loại (Enum) | Quan hệ chính | Bất biến nghiệp vụ (Domain Invariants) |
| :-: | --- | --- | --- | --- | --- |
| 1 | **User** (`users`) | `id: Int` | `UserRole`: `ADMIN`, `LIBRARIAN` | 1–N `Loan`, 1–N `AuditLog` | Email duy nhất; mật khẩu băm `bcryptjs`; khóa 15p sau 5 lần sai (`429`); không thể tự xóa hoặc xóa/hạ quyền `ADMIN` cuối cùng. |
| 2 | **Supplier** (`suppliers`) | `id: String` (`SUP-*`) | `SupplierStatus`: `ACTIVE`, `PAUSED` | 1–N `Book` | Xóa nhà cung cấp đặt `Book.supplierId = NULL` (`SetNull`), bảo toàn danh mục sách. |
| 3 | **Book** (`books`) | `code: String` (`BK-*`) | `BookStatus`: `AVAILABLE`, `BORROWED`, `MAINTENANCE` | N–1 `Supplier`, 1–N `LoanItem`, 1–N `Reservation` | Chỉ mượn được khi `AVAILABLE`; sách `MAINTENANCE` chặn cả mượn lẫn đặt trước; không xóa khi đang mượn hoặc đã có lịch sử lưu thông. |
| 4 | **Reader** (`readers`) | `id: String` (`RD-*`) | `ReaderType`: `STUDENT` (Sinh viên), `LECTURER` (Giảng viên), `PUBLIC` (Độc giả tự do)<br>`ReaderStatus`: `ACTIVE`, `LOCKED` | 1–N `Loan`, 1–N `Fine`, 1–N `Reservation` | Số thẻ `LIB-YYYY-XXX` và Email duy nhất; thẻ `LOCKED` hoặc có phạt `UNPAID` bị chặn mượn & gia hạn; đăng nhập Cổng Độc Giả bằng Email + Số thẻ. |
| 5 | **Loan** (`loans`) | `id: String` (`LN-*`) | `LoanStatus`: `BORROWED`, `OVERDUE`, `RETURNED` | N–1 `Reader`, N–1 `User`, 1–N `LoanItem`, 1–N `Fine` | Gia hạn tối đa 2 lần (`BORROWED`) hoặc 1 lần (`OVERDUE`); phiếu `RETURNED` bất biến; hủy phiếu chỉ hợp lệ trong 10 phút đầu. |
| 6 | **LoanItem** (`loan_items`) | `id: Int` | `returnedAt: DateTime?` | N–1 `Loan`, N–1 `Book` | Cặp `(loanId, bookCode)` duy nhất; hỗ trợ **trả từng cuốn riêng lẻ** trong phiếu nhiều sách. |
| 7 | **Fine** (`fines`) | `id: String` (`FN-*`) | `FineStatus`: `UNPAID`, `PAID` | N–1 `Loan?`, N–1 `Reader` | Phạt đã thu (`PAID`) không thể xóa để đảm bảo đối soát tài chính; tiền phạt tự động tính qua `FineStrategyFactory`. |
| 8 | **Reservation** (`reservations`) | `id: String` (`RS-*`) | `ReservationStatus`: `PENDING`, `NOTIFIED`, `FULFILLED`, `CANCELLED` | N–1 `Book`, N–1 `Reader?` | Hàng chờ đặt trước chặn gia hạn của người đang mượn; hỗ trợ chuyển trực tiếp thành phiếu mượn (`fulfill`). |
| 9 | **Notification** (`notifications`) | `id: String` (`NT-*`) | `NotificationType`: `INFO`, `SUCCESS`, `WARNING`, `ERROR` | Độc lập (sinh qua Observer / Dispatcher) | Hỗ trợ gửi đa kênh In-App & Email SMTP; có bộ quét nhắc hạn trả sách trước 3 ngày. |
| 10 | **AuditLog** (`audit_logs`) | `id: String` (`AL-*`) | `action: String` | N–1 `User?` | Ghi nhận tự động mọi hành vi nghiệp vụ qua Observer Pattern, hỗ trợ lọc và xuất CSV kiểm toán. |

---

## 3. Áp Dụng 5 Nguyên Lý SOLID

| Nguyên lý | Hiện thực cụ thể trong mã nguồn (`backend/src/`) | Lợi ích kiến trúc |
| --- | --- | --- |
| **S — Single Responsibility Principle (SRP)** | Tách bạch `*.controller.ts` (HTTP/DTO/Swagger), `*.service.ts` (điều phối nghiệp vụ), `repositories/*.repository.ts` (truy vấn DB), `enum-label.mapper.ts` (ánh xạ Enum ↔ nhãn tiếng Việt), và `event-listeners.service.ts` (ghi AuditLog & Notification). | Thay đổi định dạng API, nhãn tiếng Việt hay cơ chế ghi log không làm ảnh hưởng luật nghiệp vụ lõi. |
| **O — Open/Closed Principle (OCP)** | `IFineCalculationStrategy`, `IBorrowingPolicyStrategy`, và `INotificationChannelStrategy` đóng kín phần lõi điều phối, mở rộng bằng cách thêm class Strategy mới (ví dụ `PostgraduateFineStrategy`, `SmsNotificationStrategy`). | Bổ sung hạng độc giả mới hoặc kênh thông báo mới mà không sửa `if/else` trong `LoansService`. |
| **L — Liskov Substitution Principle (LSP)** | Mọi lớp con (`StudentFineStrategy`, `LecturerFineStrategy`, `PublicReaderFineStrategy`; `BorrowedLoanState`, `OverdueLoanState`, `ReturnedLoanState`; `AvailableBookState`, `BorrowedBookState`, `MaintenanceBookState`) đều tuân thủ chặt hợp đồng của interface cha. | Factory trả về bất kỳ thể hiện nào mà Service gọi đồng nhất, không cần ép kiểu hay `instanceof`. |
| **I — Interface Segregation Principle (ISP)** | `repository.interface.ts` tách nhỏ `IReadRepository<T, ID>` và `IWriteRepository<T, ID, C, U>`, sau đó hợp nhất thành `IRepository`. | Các module chỉ đọc không bị ép phụ thuộc vào phương thức ghi/xóa. |
| **D — Dependency Inversion Principle (DIP)** | `BooksService` và `ReadersService` inject abstraction qua token `@Inject(BOOK_REPOSITORY)` và `@Inject(READER_REPOSITORY)` thay vì phụ thuộc cứng vào `PrismaService`. | Dễ viết Unit Test cô lập bằng mock repository và dễ hoán đổi tầng dữ liệu. |

---

## 4. Áp Dụng 5 Design Patterns Cốt Lõi

| Design Pattern | Nhóm | Vị trí cài đặt trong `backend/src/` | Bài toán nghiệp vụ giải quyết |
| --- | --- | --- | --- |
| **Strategy Pattern** *(3 họ chiến lược)* | Behavioral | `core/strategies/fine-calculation.strategy.ts`<br>`core/strategies/borrowing-policy.strategy.ts`<br>`core/strategies/notification-channel.strategy.ts` | 1) **Tính tiền phạt**: Sinh viên 5.000đ/ngày, Giảng viên 3.000đ/ngày (miễn 2 ngày ân hạn), Độc giả tự do 8.000đ/ngày + hư hỏng 50.000đ/cuốn.<br>2) **Hạn mức mượn**: Sinh viên 5 cuốn/14 ngày, Giảng viên 10 cuốn/30 ngày, Độc giả tự do 3 cuốn/7 ngày.<br>3) **Gửi thông báo đa kênh**: In-App DB & Email SMTP (`NotificationDispatcherService`). |
| **State Pattern** *(2 máy trạng thái)* | Behavioral | `core/states/loan.state.ts`<br>`core/states/book.state.ts` | Đóng gói luật chuyển trạng thái của **Phiếu mượn** (`BORROWED` tối đa 2 lần gia hạn, `OVERDUE` tối đa 1 lần, `RETURNED` cấm sửa) và **Sách** (`AVAILABLE` cho mượn, `BORROWED` chỉ cho đặt trước, `MAINTENANCE` chặn cả mượn lẫn đặt trước). |
| **Factory Pattern** *(5 Factory)* | Creational | `core/factories/domain-id.factory.ts`<br>`FineStrategyFactory`, `BorrowingPolicyFactory`, `LoanStateFactory`, `BookStateFactory` | Sinh mã định danh miền nhất quán (`BK-`, `RD-`, `LN-`, `FN-`, `RS-`, `NT-`, `AL-`, `SUP-`, thẻ `LIB-YYYY-XXX`) và ánh xạ Enum sang đối tượng Strategy/State tương ứng. |
| **Observer Pattern** | Behavioral | `core/events/domain-events.ts`<br>`core/events/event-listeners.service.ts` | Các Service phát sự kiện miền (`domain.audit.recorded`, `domain.notification.created`) qua `@nestjs/event-emitter`; `DomainEventListeners` lắng nghe và ghi bảng `audit_logs` & `notifications` bất đồng bộ tách rời khỏi luồng chính. |
| **Repository Pattern** | Enterprise / Structural | `core/interfaces/repository.interface.ts`<br>`modules/books/repositories/`<br>`modules/readers/repositories/` | Ẩn chi tiết truy vấn Prisma phía sau interface `IRepository`, bảo đảm DIP và giúp `books.service.spec.ts` kiểm thử nhanh không cần DB thật. |

---

## 5. Hệ Thống Sơ Đồ UML Chi Tiết

### 5.1. Sơ Đồ Lớp Đầy Đủ (UML Class Diagram — 5 Core OOAD Patterns)

```mermaid
classDiagram
    class IFineCalculationStrategy {
        <<interface>>
        +strategyName: string
        +dailyRate: number
        +graceDays: number
        +damageFeePerBook: number
        +calculate(input: FineCalculationInput) FineCalculationResult
    }
    class BaseFineStrategy {
        <<abstract>>
        +damageFeePerBook = 50000
        +calculate(input: FineCalculationInput) FineCalculationResult
    }
    class StudentFineStrategy {
        +dailyRate = 5000
        +graceDays = 0
    }
    class LecturerFineStrategy {
        +dailyRate = 3000
        +graceDays = 2
    }
    class PublicReaderFineStrategy {
        +dailyRate = 8000
        +graceDays = 0
    }
    class FineStrategyFactory {
        +getStrategy(readerType: ReaderType) IFineCalculationStrategy
    }

    IFineCalculationStrategy <|.. BaseFineStrategy
    BaseFineStrategy <|-- StudentFineStrategy
    BaseFineStrategy <|-- LecturerFineStrategy
    BaseFineStrategy <|-- PublicReaderFineStrategy
    FineStrategyFactory --> IFineCalculationStrategy : resolves

    class IBorrowingPolicyStrategy {
        <<interface>>
        +readerType: ReaderType
        +label: string
        +maxConcurrentBooks: number
        +defaultLoanDays: number
    }
    class StudentBorrowingPolicy {
        +maxConcurrentBooks = 5
        +defaultLoanDays = 14
    }
    class LecturerBorrowingPolicy {
        +maxConcurrentBooks = 10
        +defaultLoanDays = 30
    }
    class PublicBorrowingPolicy {
        +maxConcurrentBooks = 3
        +defaultLoanDays = 7
    }
    class BorrowingPolicyFactory {
        +getPolicy(type: ReaderType) IBorrowingPolicyStrategy
    }

    IBorrowingPolicyStrategy <|.. StudentBorrowingPolicy
    IBorrowingPolicyStrategy <|.. LecturerBorrowingPolicy
    IBorrowingPolicyStrategy <|.. PublicBorrowingPolicy
    BorrowingPolicyFactory --> IBorrowingPolicyStrategy : resolves

    class INotificationChannelStrategy {
        <<interface>>
        +channelName: string
        +send(payload: NotificationDispatchPayload) Promise
    }
    class InAppNotificationStrategy
    class EmailNotificationStrategy
    class NotificationDispatcherService {
        +dispatch(channels, payload) Promise
    }

    INotificationChannelStrategy <|.. InAppNotificationStrategy
    INotificationChannelStrategy <|.. EmailNotificationStrategy
    NotificationDispatcherService --> INotificationChannelStrategy : dispatches

    class ILoanState {
        <<interface>>
        +status: LoanStatus
        +maxRenewals: number
        +assertCanRenew(count: number) void
        +assertCanReturn() void
    }
    class BorrowedLoanState { +maxRenewals = 2 }
    class OverdueLoanState { +maxRenewals = 1 }
    class ReturnedLoanState { +maxRenewals = 0 }
    class LoanStateFactory {
        +getState(status: LoanStatus) ILoanState
    }

    ILoanState <|.. BorrowedLoanState
    ILoanState <|.. OverdueLoanState
    ILoanState <|.. ReturnedLoanState
    LoanStateFactory --> ILoanState : resolves

    class IBookState {
        <<interface>>
        +status: BookStatus
        +assertCanBorrow(bookCode: string) void
        +assertCanReserve(bookCode: string) void
    }
    class AvailableBookState
    class BorrowedBookState
    class MaintenanceBookState
    class BookStateFactory {
        +getState(status: BookStatus) IBookState
    }

    IBookState <|.. AvailableBookState
    IBookState <|.. BorrowedBookState
    IBookState <|.. MaintenanceBookState
    BookStateFactory --> IBookState : resolves

    class DomainIdFactory {
        +createId(prefix: DomainPrefix) string
        +createLibraryCardNumber(year?: number) string
    }
    class DomainEventListeners {
        +handleAuditRecorded(payload: AuditEventPayload) Promise
        +handleNotificationCreated(payload: NotificationEventPayload) Promise
    }
    class IReadRepository~T,ID~ {
        <<interface>>
        +findAll() Promise
        +findById(id: ID) Promise
    }
    class IWriteRepository~T,ID,C,U~ {
        <<interface>>
        +create(data: C) Promise
        +update(id: ID, data: U) Promise
        +delete(id: ID) Promise
    }
    class IRepository~T,ID,C,U~ { <<interface>> }
    IReadRepository <|-- IRepository
    IWriteRepository <|-- IRepository

    class LoansService {
        +create(dto, user) Promise
        +update(id, dto, user) Promise
        +returnItems(id, dto, user) Promise
        +previewReturnFine(id, damagedBooks) Promise
        +remove(id, user) Promise
    }
    LoansService --> FineStrategyFactory
    LoansService --> BorrowingPolicyFactory
    LoansService --> LoanStateFactory
    LoansService --> BookStateFactory
    LoansService --> DomainIdFactory
    LoansService ..> DomainEventListeners : emits DomainEvents
```

### 5.2. Sơ Đồ Máy Trạng Thái (UML State Machine Diagrams)

#### Vòng đời đối tượng Sách (`BookStatus`)
```mermaid
stateDiagram-v2
    [*] --> AVAILABLE : Nhập sách mới (BK-XXXX)
    AVAILABLE --> BORROWED : Lập phiếu mượn (AvailableBookState.assertCanBorrow)
    BORROWED --> AVAILABLE : Trả sách toàn phần / từng cuốn
    AVAILABLE --> MAINTENANCE : Đưa đi bảo trì / sửa chữa
    MAINTENANCE --> AVAILABLE : Hoàn tất bảo trì
    BORROWED --> BORROWED : Cho phép độc giả khác đặt trước (Reservation)
    MAINTENANCE --> MAINTENANCE : Chặn mượn & chặn đặt trước
```

#### Vòng đời đối tượng Phiếu Mượn (`LoanStatus`)
```mermaid
stateDiagram-v2
    [*] --> BORROWED : Lập phiếu mượn (renewCount = 0)
    BORROWED --> BORROWED : Gia hạn (renewCount < 2, không có Reservation)
    BORROWED --> OVERDUE : Quá hạn trả (today > dueDate)
    OVERDUE --> OVERDUE : Gia hạn đặc biệt tại quầy (renewCount < 1)
    BORROWED --> RETURNED : Trả hết sách trong phiếu
    OVERDUE --> RETURNED : Trả hết sách + Sinh Fine (FineStrategyFactory)
    BORROWED --> [*] : Hủy phiếu trong 10 phút đầu (DELETE /loans/:id)
    RETURNED --> [*] : Bất biến (ReturnedLoanState chặn gia hạn/trả lại)
```

#### Vòng đời đối tượng Đặt Trước (`ReservationStatus`)
```mermaid
stateDiagram-v2
    [*] --> PENDING : Độc giả / Thủ thư tạo đặt trước
    PENDING --> NOTIFIED : Sách trả về → Gửi thông báo đến nhận
    NOTIFIED --> FULFILLED : Chuyển thành phiếu mượn (POST /reservations/:id/fulfill)
    PENDING --> FULFILLED : Chuyển trực tiếp thành phiếu mượn (khi sách AVAILABLE)
    PENDING --> CANCELLED : Hủy đặt trước
    NOTIFIED --> CANCELLED : Hết hạn giữ chỗ / Độc giả hủy
    FULFILLED --> [*]
    CANCELLED --> [*]
```

### 5.3. Sơ Đồ Thực Thể Liên Kết (ERD — NeonDB PostgreSQL 3NF)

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

    USERS {
        int id PK
        string name
        string email UK
        string password_hash
        enum role "ADMIN | LIBRARIAN"
    }
    SUPPLIERS {
        string id PK "SUP-*"
        string name
        string contact
        string phone
        string email
        int book_count
        enum status "ACTIVE | PAUSED"
    }
    BOOKS {
        string code PK "BK-*"
        string cover
        string title
        string author
        string category
        string isbn
        int publish_year
        enum status "AVAILABLE | BORROWED | MAINTENANCE"
        string supplier_id FK
    }
    READERS {
        string id PK "RD-*"
        string name
        string card UK "LIB-YYYY-XXX"
        string phone
        string email UK
        enum type "STUDENT | LECTURER | PUBLIC"
        enum status "ACTIVE | LOCKED"
    }
    LOANS {
        string id PK "LN-*"
        string reader_id FK
        int created_by_id FK
        date loan_date
        date due_date
        date return_date
        int renew_count
        enum status "BORROWED | OVERDUE | RETURNED"
    }
    LOAN_ITEMS {
        int id PK
        string loan_id FK
        string book_code FK
        datetime returned_at
    }
    FINES {
        string id PK "FN-*"
        string loan_id FK
        string reader_id FK
        int amount
        string reason
        enum status "UNPAID | PAID"
        date issued_date
        datetime paid_at
    }
    RESERVATIONS {
        string id PK "RS-*"
        string book_code FK
        string reader_id FK
        string reader_name
        string email
        enum status "PENDING | NOTIFIED | FULFILLED | CANCELLED"
    }
    NOTIFICATIONS {
        string id PK "NT-*"
        string title
        string message
        enum type "INFO | SUCCESS | WARNING | ERROR"
        boolean is_read
    }
    AUDIT_LOGS {
        string id PK "AL-*"
        string action
        string details
        string actor_name
        int user_id FK
    }
```

### 5.4. Sơ Đồ Tuần Tự (Sequence Diagrams)

#### 5.4.1. Quy Trình Lập Phiếu Mượn Sách (`POST /api/loans`)
```mermaid
sequenceDiagram
    actor Librarian as Thủ thư (Next.js UI)
    participant Guard as JwtAuthGuard + RolesGuard
    participant Ctrl as LoansController
    participant Svc as LoansService
    participant Policy as BorrowingPolicyFactory
    participant BookState as BookStateFactory
    participant IdFac as DomainIdFactory
    participant DB as NeonDB ($transaction)
    participant Obs as DomainEventListeners

    Librarian->>Guard: POST /api/loans (readerId, bookCodes[], dueDate?)
    Guard->>Ctrl: Verified ADMIN / LIBRARIAN
    Ctrl->>Svc: create(dto, user)
    Svc->>DB: Kiểm tra Reader ACTIVE + tổng Fine UNPAID = 0 + sách đang mượn
    Svc->>Policy: getPolicy(reader.type)
    Policy-->>Svc: { maxConcurrentBooks, defaultLoanDays }
    Svc->>Svc: Kiểm tra currentBorrowed + requested <= maxConcurrentBooks
    loop Với mỗi bookCode
        Svc->>BookState: getState(book.status).assertCanBorrow(book.code)
        BookState-->>Svc: OK (chỉ cho phép AVAILABLE)
    end
    Svc->>IdFac: createId('LN')
    Svc->>DB: $transaction: create Loan + LoanItems, update Books -> BORROWED
    DB-->>Svc: Created Loan
    Svc-->>Obs: emit(AUDIT_RECORDED) & emit(NOTIFICATION_CREATED)
    Obs->>DB: insert AuditLog & Notification
    Svc-->>Librarian: 201 Created (Loan detail)
```

#### 5.4.2. Quy Trình Trả Sách (Toàn Phần / Từng Cuốn) & Tự Động Tính Phạt
```mermaid
sequenceDiagram
    actor Librarian as Thủ thư (Next.js UI)
    participant Ctrl as LoansController
    participant Svc as LoansService
    participant State as LoanStateFactory
    participant Strategy as FineStrategyFactory
    participant DB as NeonDB ($transaction)
    participant Obs as DomainEventListeners

    Librarian->>Ctrl: PUT /api/loans/:id hoặc POST /api/loans/:id/return-items
    Ctrl->>Svc: update() / returnItems()
    Svc->>DB: findUnique(loan + reader + items)
    Svc->>State: getState(loan.status).assertCanReturn()
    State-->>Svc: OK (chỉ hợp lệ với BORROWED / OVERDUE)
    Svc->>Strategy: getStrategy(reader.type).calculate(overdueDays, returnedCount, damagedBooks)
    Strategy-->>Svc: FineCalculationResult (amount, billableDays, reason)
    Svc->>DB: $transaction: cập nhật LoanItem.returnedAt, Book=AVAILABLE, Loan=RETURNED (nếu trả đủ), tạo Fine (nếu > 0)
    Svc->>DB: Kiểm tra Reservation PENDING của các sách vừa trả
    DB-->>Svc: Updated Loan + generatedFine + pendingReservations
    Svc-->>Obs: emit(AUDIT_RECORDED) & emit(NOTIFICATION_CREATED)
    Obs->>DB: insert AuditLog & cảnh báo hàng chờ đặt trước
    Svc-->>Librarian: 200 OK (Loan + generatedFine + reservationAlerts)
```

#### 5.4.3. Quy Trình Chuyển Đặt Trước Thành Phiếu Mượn (`POST /api/reservations/:id/fulfill`)
```mermaid
sequenceDiagram
    actor Librarian as Thủ thư (Next.js UI)
    participant ResCtrl as ReservationsController
    participant ResSvc as ReservationsService
    participant Policy as BorrowingPolicyFactory
    participant BookState as BookStateFactory
    participant DB as NeonDB ($transaction)
    participant Obs as DomainEventListeners

    Librarian->>ResCtrl: POST /api/reservations/:id/fulfill
    ResCtrl->>ResSvc: fulfill(reservationId, user)
    ResSvc->>DB: Tìm Reservation + Book + Reader (theo readerId hoặc email)
    ResSvc->>BookState: getState(book.status).assertCanBorrow(book.code)
    ResSvc->>Policy: getPolicy(reader.type) → kiểm tra hạn mức & nợ phạt
    ResSvc->>DB: $transaction: tạo Loan + LoanItem, Book=BORROWED, Reservation=FULFILLED
    DB-->>ResSvc: Loan mới + Reservation FULFILLED
    ResSvc-->>Obs: emit(AUDIT_RECORDED) & emit(NOTIFICATION_CREATED)
    ResSvc-->>Librarian: 201 Created (Loan + Reservation)
```

#### 5.4.4. Quy Trình Quên Mật Khẩu Qua OTP 6 Số (`Stateless Vercel Serverless`)
```mermaid
sequenceDiagram
    actor User as Nhân sự (Next.js /forgot-password)
    participant Ctrl as AuthController
    participant Svc as AuthService
    participant Notif as NotificationDispatcherService
    participant DB as NeonDB
    participant Obs as DomainEventListeners

    User->>Ctrl: POST /api/auth/forgot-password (email)
    Ctrl->>Svc: forgotPassword(dto)
    Svc->>DB: findUnique(user by email)
    Svc->>Svc: Sinh OTP 6 số + băm bcrypt + ký challengeToken (10 phút)
    Svc->>Notif: dispatch(['email'], OTP payload)
    Svc-->>Obs: emit(AUDIT_RECORDED)
    Svc-->>User: 200 OK (challengeToken + message)
    User->>Ctrl: POST /api/auth/reset-password (email, otp, newPass, challengeToken)
    Ctrl->>Svc: resetPassword(dto)
    Svc->>Svc: verify(challengeToken) & bcrypt.compare(otp, otpHash)
    Svc->>DB: update user.passwordHash
    Svc-->>Obs: emit(AUDIT_RECORDED)
    Svc-->>User: 200 OK (Đặt lại mật khẩu thành công)
```

---

## 6. Ma Trận Nghiệp Vụ Đầy Đủ 10 Đối Tượng

| Đối tượng | Nghiệp vụ & Luật kinh doanh đã hoàn thiện |
| --- | --- |
| **User (Nhân sự & RBAC)** | Đăng nhập JWT, khóa 15p sau 5 lần sai (`429`), quên mật khẩu OTP 6 số, hồ sơ, đổi mật khẩu, quản trị nhân sự RBAC (`RolesGuard` chỉ cho `ADMIN` tạo/sửa/đổi vai trò/reset mật khẩu/xóa, chặn tự xóa & xóa Admin cuối cùng). |
| **Book (Sách)** | CRUD + upload ảnh bìa tương thích Vercel, lọc đa tiêu chí, chuyển trạng thái bảo trì, gợi ý sách liên quan (`GET /books/:code/related`), xem lịch sử mượn trả & hàng chờ, chặn xóa sách đang mượn hoặc đã có lịch sử lưu thông. |
| **Reader (Độc giả)** | CRUD theo 3 nhóm (`Sinh viên`, `Giảng viên`, `Độc giả tự do`), kiểm tra trùng Email/Số thẻ, khóa/mở khóa thẻ nhanh, hiển thị hạn mức mượn theo `BorrowingPolicyFactory` và tổng nợ phạt, chặn xóa độc giả đã có lịch sử. |
| **Loan (Mượn trả)** | Lập phiếu kiểm tra thẻ hoạt động + chặn nợ phạt + hạn mức + State sách; **trả từng cuốn riêng lẻ** hoặc trả toàn bộ; tự động tính phạt Strategy & cảnh báo hàng chờ; gia hạn tối đa 2 lần; hủy phiếu trong 10 phút đầu; in biên lai `@media print`. |
| **Reservation (Đặt trước)** | Đặt trước từ danh mục hoặc Cổng Độc Giả (chặn sách bảo trì), quản lý hàng chờ (`/reservations`), gửi thông báo đa kênh (`NotificationDispatcherService`), **chuyển trực tiếp thành phiếu mượn (`POST /reservations/:id/fulfill`)**, hủy/xóa. |
| **Fine (Tiền phạt)** | Tự động sinh khi trả trễ/hư hỏng, bộ tính thử Strategy (`POST /fines/calculate`), tạo thủ công, thu tiền phạt (`PATCH /fines/:id/paid`), hủy/miễn phạt chưa thu (chặn xóa phạt đã thu). |
| **Supplier (Nhà cung cấp)** | CRUD, tìm kiếm & lọc trạng thái, bật/tắt trạng thái hợp tác, xem danh mục sách cung cấp. |
| **Notification (Thông báo)** | Tự động sinh qua Observer Pattern, tạo thông báo nội bộ, quét & gửi **nhắc hạn trả sách trước 3 ngày** (`POST /notifications/send-due-reminders`), đánh dấu đã đọc (1 / tất cả), xóa. |
| **AuditLog (Nhật ký)** | Tự động ghi mọi hành động nghiệp vụ qua Observer Pattern, tìm kiếm + lọc theo hành động, xuất CSV kiểm toán. |
| **Report & System** | Báo cáo KPI thật từ NeonDB, lọc Từ ngày – Đến ngày – Thể loại, 3 biểu đồ Chart.js, Top 5 sách/độc giả, xuất CSV & In/PDF; Backup/Restore toàn hệ thống dạng JSON snapshot trong `$transaction` (`/system`, chỉ `ADMIN`). |

---

## 7. Đối Chiếu Báo Cáo Đồ Án Gốc (`BaoCaoDoAn_HeTHongThuVien.docx`) & Nâng Cấp

| Hạng mục từ `BaoCaoDoAn_HeTHongThuVien.docx` | Hiện trạng bản cũ (React Vite + Laravel + MySQL) | Nâng cấp ở bản phục dựng (Next.js 15 + NestJS 11 + NeonDB + Vercel) |
| --- | --- | --- |
| **UC-01 / RQ-05**: Bảo mật đăng nhập, OTP quên mật khẩu & chống brute-force | Chỉ lưu `localStorage`, không có JWT Guard, chưa có OTP quên mật khẩu | JWT stateless + `bcryptjs` + khóa 15 phút sau 5 lần sai (`429`) + luồng **Quên mật khẩu qua OTP 6 số** (`/forgot-password`). |
| **UC-02 / RQ-15**: Tạo phiếu mượn & hủy trong 10p | Chưa kiểm tra hạn mức/nợ phạt, chưa có bảng 5 phiếu gần nhất, chưa có hủy trong 10p | Tìm nhanh sách sẵn sàng, bảng **5 phiếu gần nhất**, kiểm tra nợ phạt & hạn mức (`BorrowingPolicyFactory`), hủy trong 10p (`DELETE /api/loans/:id`). *(Phạm vi thuần phần mềm — không nhúng phần cứng quét mã vạch).* |
| **UC-03 / TC03 / RQ-12**: Tra cứu sách, hạn trả dự kiến, gợi ý sách | Chưa hiển thị ngày hẹn trả dự kiến, chưa có gợi ý sách liên quan | Hiển thị ngày **Dự kiến trả** khi sách đang mượn, phân trang 10 sách/trang, Bảng ↔ Lưới ảnh bìa, xuất CSV, **Gợi ý tài liệu liên quan** (`GET /books/:code/related`). |
| **UC-04 / TC06 / RQ-19**: Gia hạn sách trực tiếp & trực tuyến | Chưa có độc giả tự gia hạn trực tuyến, chưa chặn khi có người đặt trước | Thủ thư chọn nhanh **7 / 14 / 21 ngày**; độc giả tự gia hạn qua **Cổng Độc Giả (`/portal`)**; áp dụng **State Pattern** & chặn khi có hàng chờ đặt trước. |
| **UC-05 / TC05**: Trả sách từng cuốn & tự động tính phạt | Chưa hỗ trợ trả từng cuốn riêng lẻ | Hỗ trợ **trả từng cuốn (`POST /loans/:id/return-items`)** hoặc trả cả phiếu; tự động tính phạt theo **Strategy Pattern** & báo hàng chờ đặt trước. |
| **UC-06 / RQ-23 / TC09**: Báo cáo lọc theo ngày/thể loại & Xuất PDF/CSV | Biểu đồ hardcode số liệu giả | Truy vấn thật từ NeonDB, lọc **Từ ngày — Đến ngày — Thể loại**, 3 biểu đồ Chart.js, Top 5 sách & độc giả, quá hạn, **In / Xuất PDF** & **Xuất CSV**. |
| **UC-15**: In biên lai phiếu mượn | Chưa có mẫu in biên lai | Nút **In biên lai** tại `/loans/[id]` với layout `@media print` chuẩn (ẩn Sidebar/Header, có khung ký tên). |
| **UC-16 / UC-18 / RQ-20**: Sao lưu & Khôi phục dữ liệu (Admin) | Chưa có giao diện Backup/Restore | Module `SystemBackupModule` (`GET /system/backup`, `POST /system/restore`) + trang [`frontend/src/app/system/page.tsx`](../frontend/src/app/system/page.tsx) khôi phục JSON snapshot trong `$transaction`. |
| **RQ-09**: Nhắc hạn trả sách trước 3 ngày | Chưa có quét & gửi nhắc hạn | Endpoint `POST /api/notifications/send-due-reminders` + nút **Nhắc hạn trả (3 ngày)** trên `/notifications`. |
| **RQ-12 / RQ-18**: Cổng Độc Giả & Phân quyền 3 lớp RBAC | Chưa có Cổng Độc Giả tự phục vụ | Phân quyền `ADMIN` / `LIBRARIAN` / `READER`; **Cổng Độc Giả (`/portal`)** đăng nhập bằng Email + Số thẻ, đặt trước, tự gia hạn và nhận **gợi ý sách cá nhân hóa**. |
| **Hiệu năng Cloud (Vercel + NeonDB)** | Region `iad1` gọi sang NeonDB Singapore tốn 4–5s | Ghim `"regions": ["sin1"]` (Singapore) cho cả Backend & Frontend, JWT stateless, gộp truy vấn `groupBy`, cache badge thông báo. |

---

## 8. Liên Kết Tài Liệu Liên Quan

- [Đặc tả Use Cases & Luồng Nghiệp Vụ (Workflows)](./USE_CASES_AND_WORKFLOWS.md)
- [Đặc tả REST API & Ma trận Phân quyền RBAC](./API_SPECIFICATION.md)
- [Báo cáo Kiểm thử Tự động & QA](./qa/test-report.md)
- [Architecture Decision Records (ADRs)](./adr/0001-ooad-core-patterns-nestjs.md)
- [Hướng dẫn Cài đặt, Deploy Vercel & Kịch bản Demo](./guides/deployment-and-demo-guide.md)
