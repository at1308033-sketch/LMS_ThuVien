# Đặc tả kiến trúc và thiết kế hướng đối tượng (OOAD) - LMS Thư Viện

> [!NOTE]
> Phiên bản mục tiêu dành cho **Hệ thống Quản lý Thư viện Trường Tiểu học & THCS** (22 bảng, Pure OOP Domain Core, 4 vai trò RBAC) đã được cập nhật và tách thành bộ tài liệu chuyên biệt trong [requirements-and-use-cases.md](./requirements/requirements-and-use-cases.md), [domain-model-and-class-diagram.md](./uml/domain-model-and-class-diagram.md), [sequence-diagrams.md](./uml/sequence-diagrams.md), [database-design-and-erd.md](./database/database-design-and-erd.md), [architecture-and-components.md](./architecture/architecture-and-components.md) và [ADR-0004](./adr/0004-school-lms-domain-redesign.md). Nội dung bên dưới lưu lại đặc tả nền tảng giai đoạn khởi đầu để đối chiếu lịch sử tiến hóa kiến trúc.

Đặc tả kiến trúc phân lớp, mô hình đối tượng (BCE), 5 nguyên lý SOLID, 5 Design Patterns, các sơ đồ UML (Component, Class, State, Sequence) và lược đồ cơ sở dữ liệu ERD (3NF) của hệ thống LMS Thư Viện.

## 1. Kiến trúc phân lớp (Layered Architecture)

Hệ thống LMS Thư Viện tách biệt phần giao diện (`Next.js 15 App Router`) và phần xử lý API (`Stateless NestJS 11`), cùng triển khai tại vùng `sin1` (Singapore) trên Vercel để giảm độ trễ kết nối tới NeonDB PostgreSQL (Singapore).

```mermaid
flowchart TB
    subgraph Client["Presentation Layer - Next.js 15 App Router (27 Routes, Vercel sin1)"]
        UI["Cổng Quản trị (Admin / Thủ thư) & Cổng Độc Giả (/portal)"]
        AUTHCTX["AuthContext (JWT & RBAC Session)"]
        AXIOS["Axios Centralized Client (frontend/src/services/api.ts)"]
        UI --> AUTHCTX
        UI --> AXIOS
        AUTHCTX --> AXIOS
    end

    subgraph Security["Cross-Cutting Layer - NestJS 11 Pipeline"]
        JWT["JwtAuthGuard (Passport Stateless JWT)"]
        RBAC["RolesGuard (@Roles: ADMIN / LIBRARIAN / READER)"]
        VAL["Global ValidationPipe (class-validator DTO)"]
        FLT["Global PrismaExceptionFilter (P2002 / P2025 / P2003)"]
    end

    subgraph App["Application Layer - 13 Feature Modules"]
        CTRL["Thin Controllers (Routing, Swagger /api/docs, Guards)"]
        SVC["Domain Services (ACID $transaction Orchestration)"]
        CTRL --> SVC
    end

    subgraph Core["OOAD Domain Core - backend/src/core/"]
        STR["Strategy Pattern (Fine / BorrowingPolicy / NotificationChannel)"]
        STA["State Pattern (LoanState / BookState)"]
        FAC["Factory Pattern (DomainIdFactory & Pattern Factories)"]
        OBS["Observer Pattern (EventEmitter2 + DomainEventListeners)"]
        REP["Repository Abstractions (IReadRepository / IWriteRepository)"]
    end

    subgraph Data["Persistence Layer - NeonDB PostgreSQL (Singapore)"]
        PRISMA["Prisma ORM 6 ($transaction ACID)"]
        DB[("NeonDB PostgreSQL - 10 Normalized Tables, 9 Enums")]
        PRISMA --> DB
    end

    AXIOS -->|HTTPS JSON + Bearer JWT| JWT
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

| Tầng kiến trúc | Công nghệ chính | Trách nhiệm |
| --- | --- | --- |
| Presentation | Next.js 15 (App Router), React 19, TypeScript 5.8, Tailwind CSS 3.4, Chart.js | 27 routes quản trị và Cổng Độc Giả (`/portal`), biểu đồ thống kê, kiểm soát hiển thị theo `AuthContext`. |
| API và Cross-Cutting | NestJS 11, Passport JWT, `class-validator`, Swagger (`/api/docs`) | Xác thực JWT không lưu session trên RAM, kiểm tra phân quyền 3 tầng RBAC, kiểm tra DTO và chuẩn hóa lỗi Prisma. |
| Domain Core (OOAD) | TypeScript (`backend/src/core/`) và `@nestjs/event-emitter` | Chứa luật nghiệp vụ biến thiên bằng Strategy, State, Factory, Observer và Repository. |
| Persistence | Prisma ORM 6 và NeonDB PostgreSQL (Singapore) | Lưu 10 bảng chuẩn hóa 3NF với 9 Enum, khóa ngoại và chỉ mục; hỗ trợ giao dịch `$transaction`. |

## 2. Mô hình đối tượng hệ thống (BCE)

Hệ thống phân lớp theo mô hình Boundary, Control và Entity:
- Boundary Objects gồm 13 NestJS Controllers (`backend/src/modules/*/*.controller.ts`) và 27 trang Next.js App Router (`frontend/src/app/**/page.tsx`).
- Control Objects gồm các Domain Services (`*.service.ts`) phối hợp cùng các lớp trong `backend/src/core/` (Strategies, States, Factories, Event Listeners).
- Entity Objects gồm 10 thực thể miền định nghĩa trong `backend/prisma/schema.prisma`:

| # | Thực thể | Khóa chính | Trạng thái / Phân loại (Enum) | Quan hệ chính | Bất biến nghiệp vụ |
| :-: | --- | --- | --- | --- | --- |
| 1 | `User` (`users`) | `id: Int` | `UserRole`: `ADMIN`, `LIBRARIAN` | 1-N `Loan`, 1-N `AuditLog` | Email duy nhất; mật khẩu băm `bcryptjs`; khóa 15p sau 5 lần sai (`429`); chặn tự xóa và chặn xóa hoặc hạ quyền `ADMIN` cuối cùng. |
| 2 | `Supplier` (`suppliers`) | `id: String` (`SUP-*`) | `SupplierStatus`: `ACTIVE`, `PAUSED` | 1-N `Book` | Khi xóa nhà cung cấp, `Book.supplierId` chuyển về `NULL` (`SetNull`) để giữ nguyên danh mục sách. |
| 3 | `Book` (`books`) | `code: String` (`BK-*`) | `BookStatus`: `AVAILABLE`, `BORROWED`, `MAINTENANCE` | N-1 `Supplier`, 1-N `LoanItem`, 1-N `Reservation` | Chỉ cho mượn khi `AVAILABLE`; sách `MAINTENANCE` chặn cả mượn lẫn đặt trước; không xóa khi đang mượn hoặc đã có lịch sử lưu thông. |
| 4 | `Reader` (`readers`) | `id: String` (`RD-*`) | `ReaderType`: `STUDENT`, `LECTURER`, `PUBLIC`; `ReaderStatus`: `ACTIVE`, `LOCKED` | 1-N `Loan`, 1-N `Fine`, 1-N `Reservation` | Số thẻ `LIB-YYYY-XXX` và Email duy nhất; thẻ `LOCKED` hoặc còn phạt `UNPAID` bị chặn mượn và gia hạn; đăng nhập `/portal` bằng Email + Số thẻ. |
| 5 | `Loan` (`loans`) | `id: String` (`LN-*`) | `LoanStatus`: `BORROWED`, `OVERDUE`, `RETURNED` | N-1 `Reader`, N-1 `User`, 1-N `LoanItem`, 1-N `Fine` | Gia hạn tối đa 2 lần (`BORROWED`) hoặc 1 lần (`OVERDUE`); phiếu `RETURNED` không thể sửa; hủy phiếu chỉ hợp lệ trong 10 phút đầu. |
| 6 | `LoanItem` (`loan_items`) | `id: Int` | `returnedAt: DateTime?` | N-1 `Loan`, N-1 `Book` | Cặp `(loanId, bookCode)` duy nhất; theo dõi ngày trả của từng cuốn để trả lẻ trong phiếu nhiều sách. |
| 7 | `Fine` (`fines`) | `id: String` (`FN-*`) | `FineStatus`: `UNPAID`, `PAID` | N-1 `Loan?`, N-1 `Reader` | Khoản phạt đã thu (`PAID`) không được xóa để giữ đối soát tài chính; tiền phạt tự tính qua `FineStrategyFactory`. |
| 8 | `Reservation` (`reservations`) | `id: String` (`RS-*`) | `ReservationStatus`: `PENDING`, `NOTIFIED`, `FULFILLED`, `CANCELLED` | N-1 `Book`, N-1 `Reader?` | Hàng chờ đặt trước chặn gia hạn của người đang mượn sách đó; cho phép chuyển trực tiếp thành phiếu mượn (`fulfill`). |
| 9 | `Notification` (`notifications`) | `id: String` (`NT-*`) | `NotificationType`: `INFO`, `SUCCESS`, `WARNING`, `ERROR` | Độc lập (sinh qua Observer / Dispatcher) | Hỗ trợ gửi In-App và Email SMTP; có tác vụ quét nhắc hạn trả sách trước 3 ngày. |
| 10 | `AuditLog` (`audit_logs`) | `id: String` (`AL-*`) | `action: String` | N-1 `User?` | Tự động ghi nhận các thao tác nghiệp vụ qua Observer Pattern, hỗ trợ lọc theo hành động và xuất CSV. |

## 3. Áp dụng 5 nguyên lý SOLID

| Nguyên lý | Cách hiện thực trong `backend/src/` | Tác dụng |
| --- | --- | --- |
| Single Responsibility Principle (SRP) | Tách riêng `*.controller.ts` (HTTP/DTO/Swagger), `*.service.ts` (điều phối nghiệp vụ), `repositories/*.repository.ts` (truy vấn Prisma), `enum-label.mapper.ts` (chuyển đổi Enum với nhãn tiếng Việt) và `event-listeners.service.ts` (ghi AuditLog và Notification). | Sửa định dạng JSON hay nhãn hiển thị không làm động chạm tới luật tính phạt hay chuyển trạng thái. |
| Open/Closed Principle (OCP) | `IFineCalculationStrategy`, `IBorrowingPolicyStrategy` và `INotificationChannelStrategy` đóng phần gọi xử lý ở Service và mở rộng bằng cách thêm lớp mới như `LecturerFineStrategy` hoặc `EmailNotificationStrategy`. | Thêm hạng độc giả mới hay kênh thông báo mới không phải sửa `if/else` trong `LoansService`. |
| Liskov Substitution Principle (LSP) | Mọi lớp con (`StudentFineStrategy`, `LecturerFineStrategy`, `PublicReaderFineStrategy`; `BorrowedLoanState`, `OverdueLoanState`, `ReturnedLoanState`; `AvailableBookState`, `BorrowedBookState`, `MaintenanceBookState`) giữ nguyên hợp đồng đầu vào/đầu ra của interface cha. | Factory trả về bất kỳ lớp con nào và Service gọi chung một phương thức mà không cần kiểm tra `instanceof`. |
| Interface Segregation Principle (ISP) | `repository.interface.ts` tách `IReadRepository<T, ID>` và `IWriteRepository<T, ID, C, U>`, rồi mới ghép thành `IRepository`. | Các chỗ chỉ cần đọc dữ liệu không bị buộc phụ thuộc phương thức ghi hoặc xóa. |
| Dependency Inversion Principle (DIP) | `BooksService` và `ReadersService` inject abstraction qua token `@Inject(BOOK_REPOSITORY)` và `@Inject(READER_REPOSITORY)` thay vì gọi trực tiếp `PrismaService`. | Viết Unit Test bằng mock repository nhanh mà không cần database thật. |

## 4. Áp dụng 5 Design Patterns cốt lõi

| Design Pattern | Nhóm | Vị trí cài đặt trong `backend/src/` | Bài toán giải quyết |
| --- | --- | --- | --- |
| Strategy Pattern (3 họ chiến lược) | Behavioral | `core/strategies/fine-calculation.strategy.ts`, `core/strategies/borrowing-policy.strategy.ts`, `core/strategies/notification-channel.strategy.ts` | 1) Tính tiền phạt: Sinh viên 5.000đ/ngày, Giảng viên 3.000đ/ngày (miễn 2 ngày ân hạn), Độc giả tự do 8.000đ/ngày, cộng 50.000đ/cuốn hư hỏng.<br>2) Hạn mức mượn: Sinh viên 5 cuốn/14 ngày, Giảng viên 10 cuốn/30 ngày, Độc giả tự do 3 cuốn/7 ngày.<br>3) Kênh thông báo: In-App và Email SMTP (`NotificationDispatcherService`). |
| State Pattern (2 máy trạng thái) | Behavioral | `core/states/loan.state.ts`, `core/states/book.state.ts` | Kiểm soát chuyển trạng thái hợp lệ cho Phiếu mượn (`BORROWED` gia hạn tối đa 2 lần, `OVERDUE` tối đa 1 lần, `RETURNED` cấm sửa) và Sách (`AVAILABLE` cho mượn, `BORROWED` chỉ cho đặt trước, `MAINTENANCE` chặn cả mượn lẫn đặt trước). |
| Factory Pattern (5 Factory) | Creational | `core/factories/domain-id.factory.ts`, `FineStrategyFactory`, `BorrowingPolicyFactory`, `LoanStateFactory`, `BookStateFactory` | Tạo mã nghiệp vụ đồng nhất (`BK-`, `RD-`, `LN-`, `FN-`, `RS-`, `NT-`, `AL-`, `SUP-`, thẻ `LIB-YYYY-XXX`) và trả về đúng Strategy hoặc State theo Enum. |
| Observer Pattern | Behavioral | `core/events/domain-events.ts`, `core/events/event-listeners.service.ts` | Service phát sự kiện miền (`domain.audit.recorded`, `domain.notification.created`) qua `@nestjs/event-emitter`; `DomainEventListeners` nhận sự kiện để ghi bảng `audit_logs` và `notifications` tách khỏi luồng chính. |
| Repository Pattern | Enterprise / Structural | `core/interfaces/repository.interface.ts`, `modules/books/repositories/`, `modules/readers/repositories/` | Che chi tiết truy vấn Prisma phía sau interface `IRepository`, giữ đúng DIP và giúp `books.service.spec.ts` chạy unit test với mock repository. |

## 5. Hệ thống sơ đồ UML

### 5.1. Sơ đồ lớp (UML Class Diagram - 5 Core OOAD Patterns)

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

### 5.2. Sơ đồ máy trạng thái (State Machine Diagrams)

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
    PENDING --> NOTIFIED : Sách trả về -> Gửi thông báo đến nhận
    NOTIFIED --> FULFILLED : Chuyển thành phiếu mượn (POST /reservations/:id/fulfill)
    PENDING --> FULFILLED : Chuyển trực tiếp thành phiếu mượn (khi sách AVAILABLE)
    PENDING --> CANCELLED : Hủy đặt trước
    NOTIFIED --> CANCELLED : Hết hạn giữ chỗ / Độc giả hủy
    FULFILLED --> [*]
    CANCELLED --> [*]
```

### 5.3. Sơ đồ thực thể liên kết (ERD 3NF)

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

### 5.4. Sơ đồ tuần tự (Sequence Diagrams)

#### 5.4.1. Quy trình lập phiếu mượn sách (`POST /api/loans`)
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

#### 5.4.2. Quy trình trả sách (toàn phần / từng cuốn) và tính phạt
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

#### 5.4.3. Quy trình chuyển đặt trước thành phiếu mượn (`POST /api/reservations/:id/fulfill`)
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
    ResSvc->>Policy: getPolicy(reader.type) -> kiểm tra hạn mức & nợ phạt
    ResSvc->>DB: $transaction: tạo Loan + LoanItem, Book=BORROWED, Reservation=FULFILLED
    DB-->>ResSvc: Loan mới + Reservation FULFILLED
    ResSvc-->>Obs: emit(AUDIT_RECORDED) & emit(NOTIFICATION_CREATED)
    ResSvc-->>Librarian: 201 Created (Loan + Reservation)
```

#### 5.4.4. Quy trình quên mật khẩu qua OTP 6 số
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

## 6. Ma trận nghiệp vụ 10 đối tượng

| Đối tượng | Nghiệp vụ đã cài đặt |
| --- | --- |
| User | Đăng nhập JWT, khóa 15p sau 5 lần sai (`429`), quên mật khẩu OTP 6 số, sửa hồ sơ, đổi mật khẩu; chỉ `ADMIN` tạo/sửa/đổi vai trò/reset mật khẩu/xóa, chặn tự xóa và xóa Admin cuối cùng. |
| Book | CRUD + upload ảnh bìa tương thích Vercel, lọc đa tiêu chí, bật/tắt trạng thái bảo trì, gợi ý sách liên quan (`GET /books/:code/related`), xem lịch sử mượn trả và hàng chờ, chặn xóa sách đang mượn hoặc đã có lịch sử. |
| Reader | CRUD theo 3 nhóm (`Sinh viên`, `Giảng viên`, `Độc giả tự do`), kiểm tra trùng Email/Số thẻ, khóa/mở khóa thẻ, hiển thị hạn mức mượn theo `BorrowingPolicyFactory` và tổng nợ phạt, chặn xóa độc giả đã có lịch sử. |
| Loan | Lập phiếu kiểm tra thẻ hoạt động + nợ phạt + hạn mức + State sách; trả từng cuốn riêng lẻ hoặc trả cả phiếu; tự tính phạt theo `FineStrategyFactory` và cảnh báo hàng chờ; gia hạn tối đa 2 lần; hủy phiếu trong 10 phút đầu; in biên lai `@media print`. |
| Reservation | Đặt trước từ danh mục hoặc Cổng Độc Giả (chặn sách bảo trì), quản lý hàng chờ (`/reservations`), gửi thông báo đa kênh (`NotificationDispatcherService`), chuyển thẳng thành phiếu mượn (`POST /reservations/:id/fulfill`), hủy và xóa. |
| Fine | Tự động sinh khi trả trễ hoặc hư hỏng, công cụ ước tính (`POST /fines/calculate`), tạo thủ công, xác nhận thu tiền (`PATCH /fines/:id/paid`), miễn/xóa khoản phạt chưa thu (chặn xóa phạt đã thu). |
| Supplier | CRUD, tìm kiếm và lọc trạng thái, bật/tắt hợp tác, xem danh sách đầu sách đang cung cấp. |
| Notification | Tự sinh qua Observer Pattern, tạo thông báo nội bộ, quét gửi nhắc hạn trả sách trước 3 ngày (`POST /notifications/send-due-reminders`), đánh dấu đã đọc (1 hoặc tất cả), xóa. |
| AuditLog | Tự ghi mọi thao tác nghiệp vụ qua Observer Pattern, tìm kiếm và lọc theo hành động, xuất CSV. |
| Report và System | KPI thực tế từ PostgreSQL, lọc từ ngày đến ngày và thể loại, 3 biểu đồ Chart.js, Top 5 sách và độc giả, danh sách quá hạn, xuất CSV và In/PDF; Backup/Restore JSON trong `$transaction` (`/system`, chỉ `ADMIN`). |

## 7. Đối chiếu báo cáo gốc (`BaoCaoDoAn_HeTHongThuVien.docx`) và phần nâng cấp

| Hạng mục từ `BaoCaoDoAn_HeTHongThuVien.docx` | Bản cũ (React Vite + Laravel + MySQL) | Bản phục dựng (Next.js 15 + NestJS 11 + NeonDB + Vercel) |
| --- | --- | --- |
| UC-01 / RQ-05: Đăng nhập, OTP quên mật khẩu và chống brute-force | Chỉ lưu `localStorage`, không có JWT Guard, chưa có OTP quên mật khẩu | JWT stateless + `bcryptjs` + khóa 15p sau 5 lần sai (`429`) + quên mật khẩu qua OTP 6 số (`/forgot-password`). |
| UC-02 / RQ-15: Tạo phiếu mượn và hủy trong 10p | Chưa kiểm tra hạn mức hoặc nợ phạt, chưa có bảng 5 phiếu gần nhất, chưa có hủy trong 10p | Tìm nhanh sách sẵn sàng, bảng 5 phiếu gần nhất, kiểm tra nợ phạt và hạn mức (`BorrowingPolicyFactory`), hủy trong 10p (`DELETE /api/loans/:id`). Không nhúng phần cứng quét mã vạch. |
| UC-03 / TC03 / RQ-12: Tra cứu sách, hạn trả dự kiến, gợi ý sách | Chưa hiện ngày hẹn trả dự kiến, chưa có gợi ý sách liên quan | Hiện ngày dự kiến trả khi sách đang mượn, phân trang 10 sách/trang, chuyển Bảng và Lưới ảnh bìa, xuất CSV, gợi ý tài liệu liên quan (`GET /books/:code/related`). |
| UC-04 / TC06 / RQ-19: Gia hạn trực tiếp và trực tuyến | Chưa có độc giả tự gia hạn trực tuyến, chưa chặn khi có người đặt trước | Thủ thư chọn nhanh 7, 14 hoặc 21 ngày; độc giả tự gia hạn tại `/portal`; kiểm tra `LoanStateFactory` và chặn khi có người đặt trước. |
| UC-05 / TC05: Trả sách từng cuốn và tính phạt | Chưa hỗ trợ trả lẻ từng cuốn trong phiếu | Hỗ trợ trả từng cuốn (`POST /loans/:id/return-items`) hoặc trả cả phiếu; tính phạt theo `FineStrategyFactory` và báo hàng chờ đặt trước. |
| UC-06 / RQ-23 / TC09: Báo cáo lọc ngày/thể loại và Xuất PDF/CSV | Biểu đồ dùng số liệu tĩnh | Truy vấn PostgreSQL thật, lọc từ ngày đến ngày và thể loại, 3 biểu đồ Chart.js, Top 5 sách/độc giả, quá hạn, In/PDF và Xuất CSV. |
| UC-15: In biên lai phiếu mượn | Chưa có mẫu in biên lai | Nút In biên lai tại `/loans/[id]` với CSS `@media print` (ẩn Sidebar/Header, có khung ký tên). |
| UC-16 / UC-18 / RQ-20: Sao lưu và khôi phục dữ liệu | Chưa có giao diện Backup/Restore | `SystemBackupModule` (`GET /system/backup`, `POST /system/restore`) và trang [`frontend/src/app/system/page.tsx`](../frontend/src/app/system/page.tsx) khôi phục JSON snapshot trong `$transaction`. |
| RQ-09: Nhắc hạn trả sách trước 3 ngày | Chưa có chức năng quét và gửi nhắc hạn | Endpoint `POST /api/notifications/send-due-reminders` và nút nhắc hạn 3 ngày trên `/notifications`. |
| RQ-12 / RQ-18: Cổng độc giả và RBAC 3 tầng | Chưa có cổng độc giả tự phục vụ và chưa chặn API nhân sự | Phân quyền `ADMIN` / `LIBRARIAN` / `READER` bằng `RolesGuard`; Cổng Độc Giả (`/portal`) tra cứu, đặt trước, tự gia hạn và gợi ý sách cá nhân. |
| Hiệu năng Vercel và NeonDB | Region mặc định `iad1` gọi về NeonDB Singapore mất 4-5 giây | Ghim `"regions": ["sin1"]` cho cả Backend và Frontend, JWT stateless, gộp truy vấn `groupBy`, cache badge thông báo. |

## 8. Tài liệu liên quan

- [Đặc tả Use Cases và luồng nghiệp vụ](./USE_CASES_AND_WORKFLOWS.md)
- [Đặc tả REST API và ma trận phân quyền](./API_SPECIFICATION.md)
- [Báo cáo kiểm thử tự động và QA](./qa/test-report.md)
- [Architecture Decision Records (ADRs)](./adr/0001-ooad-core-patterns-nestjs.md)
- [Hướng dẫn cài đặt, deploy Vercel và kịch bản demo](./guides/deployment-and-demo-guide.md)
