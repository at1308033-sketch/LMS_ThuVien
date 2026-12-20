# Hệ thống quản lý thư viện trường trung học phổ thông (High School Library Management System)

![Next.js](https://img.shields.io/badge/Frontend-Next.js%2015%20%7C%20React%2019-000000?style=flat-square&logo=nextdotjs)
![NestJS](https://img.shields.io/badge/Backend-NestJS%2011%20%7C%20TypeScript%205.8-E0234E?style=flat-square&logo=nestjs)
![Prisma](https://img.shields.io/badge/ORM-Prisma%206%20%7C%20NeonDB%20PostgreSQL-2D3748?style=flat-square&logo=prisma)
![Vercel](https://img.shields.io/badge/Deploy-Vercel%20(sin1%20Singapore)-000000?style=flat-square&logo=vercel)
![Jest](https://img.shields.io/badge/Tests-8%2F8%20Suites%20%7C%2023%2F23%20PASS-16A34A?style=flat-square&logo=jest)
![Scope](https://img.shields.io/badge/Scope-THPT%20(Kh%E1%BB%91i%2010%2C%2011%2C%2012)-2563EB?style=flat-square)

Đồ án môn học Thiết kế phần mềm hướng đối tượng (OOAD / OOP). Hệ thống quản lý thư viện cho trường trung học phổ thông (THPT, Khối 10, 11, 12), viết theo kiến trúc Modular Monolith phân 4 tầng với `backend/` (NestJS 11, Prisma 6, NeonDB PostgreSQL) và `frontend/` (Next.js 15 App Router, Tailwind CSS 3.4).

## Mục lục

- [1. Tổng quan hệ thống và 4 vai trò RBAC](#1-tổng-quan-hệ-thống-và-4-vai-trò-rbac)
- [2. Kiến trúc phân lớp, thành phần và triển khai](#2-kiến-trúc-phân-lớp-thành-phần-và-triển-khai)
- [3. Thiết kế hướng đối tượng (Pure OOP, SOLID và Design Patterns)](#3-thiết-kế-hướng-đối-tượng-pure-oop-solid-và-design-patterns)
- [4. Vòng đời trạng thái và sơ đồ tuần tự](#4-vòng-đời-trạng-thái-và-sơ-đồ-tuần-tự)
- [5. Thiết kế cơ sở dữ liệu 3NF và sơ đồ ERD](#5-thiết-kế-cơ-sở-dữ-liệu-3nf-và-sơ-đồ-erd)
- [6. Giao diện hệ thống thực tế](#6-giao-diện-hệ-thống-thực-tế)
- [7. Cấu trúc mã nguồn và tài liệu thiết kế](#7-cấu-trúc-mã-nguồn-và-tài-liệu-thiết-kế)
- [8. Kết quả kiểm thử và biên dịch](#8-kết-quả-kiểm-thử-và-biên-dịch)
- [9. Cài đặt, nâng cấp NeonDB và kiểm thử 4 vai trò](#9-cài-đặt-nâng-cấp-neondb-và-kiểm-thử-4-vai-trò)

## 1. Tổng quan hệ thống và 4 vai trò RBAC

Hệ thống phục vụ nghiệp vụ thư viện nội bộ trường THPT cho 4 vai trò dựa trên 20 mã quyền RBAC (`User -> UserRole -> Role -> RolePermission -> Permission`):

| Tác nhân (Actor) | Vai trò trong trường THPT | Chức năng chính | Ràng buộc bảo vệ |
| --- | --- | --- | --- |
| Administrator (`ADMIN`) | Quản trị viên | Quản lý tài khoản và ma trận phân quyền RBAC (`/users`), quản lý năm học và lớp THPT Khối 10-12 (`/academic`), tạo hoặc import học sinh theo lớp, quản lý giáo viên, cấu hình chính sách mượn trả (`/policies`), xem báo cáo và `AuditLog`. | Không mở tự đăng ký công khai; chỉ Admin được khóa/mở tài khoản, sửa chính sách và đọc `audit:read`. |
| Librarian (`LIBRARIAN`) | Thủ thư | Quản lý đầu sách (`Book`, `Author`, `Publisher`, `Category` tại `/catalog`), quản lý từng bản sao vật lý (`BookCopy` tại `/inventory`), duyệt/từ chối yêu cầu giữ chỗ (`/borrow-requests`), giao sách, xác nhận trả từng cuốn, duyệt gia hạn 2 bước, quét quá hạn và ghi nhận hỏng/mất (`/circulation`). | Tách đầu sách khỏi bản sao vật lý; dùng khóa hàng bi quan chống giao trùng cùng bản sao. |
| Teacher (`TEACHER`) | Giáo viên | Đăng nhập cổng giáo viên (`/portal/teacher`), tra cứu tài liệu giảng dạy (`/search`), gửi/hủy yêu cầu mượn, theo dõi sách đang giữ và gửi đề nghị gia hạn chờ thủ thư duyệt. | Áp dụng hạn mức riêng cho nhóm `TEACHER` (mặc định 8 cuốn, 30 ngày, tối đa 2 lần gia hạn). Bị chặn `403` khỏi API quản trị. |
| Student (`STUDENT`) | Học sinh THPT (Khối 10, 11, 12) | Đăng nhập cổng học sinh (`/portal/student`), tra cứu sách theo nhan đề, tác giả, thể loại, khối khuyến nghị `10..12` (`/search`), gửi/hủy yêu cầu khi còn `PENDING`, theo dõi hạn trả và gửi yêu cầu gia hạn. | Học sinh phải thuộc một `SchoolClass` (Khối `10..12`) nằm trong `AcademicYear` đang mở (`isActive = true`) và có thẻ `ACTIVE`. |

### Sơ đồ Use Case tổng quát

```mermaid
flowchart LR
    ADMIN(["Administrator"])
    LIB(["Librarian"])
    TEACH(["Teacher"])
    STUD(["Student THPT (Khoi 10-12)"])

    subgraph SYS["High School Library Management System (THPT)"]
        UC01(("UC-01: Dang nhap JWT & Ho so"))
        UC02(("UC-02: Quan ly User & RBAC"))
        UC03(("UC-03: Nam hoc, Lop 10-12, HS & Import"))
        UC04(("UC-04: Cau hinh LibraryPolicy"))
        UC05(("UC-05: Quan ly Dau sach Book"))
        UC06(("UC-06: Quan ly Ban sao BookCopy"))
        UC07(("UC-07: Tra cuu & Loc Khoi 10-12"))
        UC08(("UC-08: Gui / Huy BorrowRequest"))
        UC09(("UC-09: Duyet & Giu cho Ban sao"))
        UC10(("UC-10: Giao sach Checkout"))
        UC11(("UC-11: Tra sach & Ghi nhan Hong/Mat"))
        UC12(("UC-12: Gia han 2 buoc"))
        UC13(("UC-13: Quet Qua han & Thong bao"))
        UC14(("UC-14: Bao cao & AuditLog"))
    end

    ADMIN --> UC01
    ADMIN --> UC02
    ADMIN --> UC03
    ADMIN --> UC04
    ADMIN --> UC14

    LIB --> UC01
    LIB --> UC05
    LIB --> UC06
    LIB --> UC09
    LIB --> UC10
    LIB --> UC11
    LIB --> UC12
    LIB --> UC13
    LIB --> UC14

    TEACH --> UC01
    TEACH --> UC07
    TEACH --> UC08
    TEACH --> UC12

    STUD --> UC01
    STUD --> UC07
    STUD --> UC08
    STUD --> UC12
```

## 2. Kiến trúc phân lớp, thành phần và triển khai

Hệ thống dùng kiến trúc Modular Monolith 4 tầng theo nguyên tắc Dependency Inversion (DIP). Tầng Presentation và Data Access phụ thuộc vào Domain Core; các file trong `backend/src/core/domain/` là TypeScript thuần, không import `@nestjs/*` hay `@prisma/client`.

### Kiến trúc thành phần hệ thống (Component Diagram)

```mermaid
flowchart TB
    subgraph FE["Presentation Frontend (Next.js 15 App Router, Vercel sin1)"]
        UI["4 Role Views (Admin, Librarian, Teacher, Student)"]
        CTX["AuthContext & ToastContext"]
        API["Centralized Axios Client (frontend/src/services/api.ts)"]
        UI --> CTX --> API
    end

    subgraph BE_PRES["API Presentation Layer (NestJS 11)"]
        CTRL["10 Thin Feature Controllers + Swagger /api/docs"]
        GUARD["JwtAuthGuard + RolesGuard (@PermissionsRequired)"]
        VAL["Global ValidationPipe & Exception Filters"]
        API -->|HTTPS + Bearer JWT| GUARD --> VAL --> CTRL
    end

    subgraph BE_BIZ["Application & Pure OOP Domain Core"]
        SVC["Use Case Services (Borrowing, Academic, Catalog, Inventory, Policy...)"]
        DOM["Pure TS Entities & VOs (Student, BookCopy, BorrowRequest, BorrowTransaction)"]
        STRAT["Policy Strategies (BorrowPolicyStrategy, ViolationPolicyStrategy)"]
        PORTS["8 Domain Ports (IUnitOfWork + 7 Repository Interfaces)"]
        CTRL --> SVC
        SVC --> DOM
        SVC --> STRAT
        SVC --> PORTS
    end

    subgraph BE_DATA["Data Access & Infrastructure (NeonDB Singapore)"]
        REPO["Prisma Repository Adapters + Mappers"]
        UOW["PrismaUnitOfWork (ACID $transaction + SKIP LOCKED)"]
        BUS["EventEmitter2 & Mailer (In-App + SMTP Notification, AuditLog)"]
        DB[("NeonDB PostgreSQL sin1 (22 Tables, 10 Enums)")]
        REPO -.->|implements| PORTS
        UOW -.->|implements| PORTS
        REPO --> DB
        UOW --> DB
        SVC -.->|Domain Events| BUS
        BUS --> DB
    end
```

### Kiến trúc triển khai trên Vercel sin1 và NeonDB Singapore

```mermaid
flowchart LR
    CLIENT["Browser (Hoc sinh THPT, Giao vien, Thu thu, Admin)"]
    V_FE["Vercel Frontend (sin1 Singapore) - Next.js 15 (22 Routes)"]
    V_BE["Vercel Serverless API (sin1 Singapore) - NestJS 11 (backend/api/index.js)"]
    NEON[("NeonDB Managed PostgreSQL (ap-southeast-1 Singapore)")]

    CLIENT -->|HTTPS Web App| V_FE
    CLIENT -->|HTTPS REST API / Bearer JWT| V_BE
    V_BE -->|Pooled PgBouncer SSL (DATABASE_URL)| NEON
```

## 3. Thiết kế hướng đối tượng (Pure OOP, SOLID và Design Patterns)

### 3.1. Các thành phần trong `backend/src/core/domain/`

Toàn bộ luật nghiệp vụ (`BR-01` đến `BR-10`) nằm trong các lớp Domain Entity, Value Object và Strategy:

- Value Objects (`value-objects/library-identifiers.vo.ts`): `LibraryCardNumber` kiểm tra định dạng số thẻ thư viện; `CopyBarcode` kiểm tra mã định danh bản sao (`CP-*` hoặc `BK-*`).
- `UserEntity` (`entities/user.entity.ts`): kiểm tra trạng thái `ACTIVE`, xác thực mật khẩu, cộng dồn số lần đăng nhập sai và khóa tạm 15 phút sau 5 lần thất bại (`BR-01`).
- `SchoolClassEntity`, `StudentEntity`, `TeacherEntity` (`entities/academic.entity.ts`): `SchoolClassEntity.assertValidHighSchoolGrade(gradeLevel)` giới hạn khối lớp THPT từ 10 đến 12; `StudentEntity` và `TeacherEntity` cùng cài đặt `IBorrowerProfile` theo hướng Composition over Inheritance.
- `BookEntity`, `BookCopyEntity` (`entities/catalog.entity.ts`): `BookEntity.validateGradeRange(min, max)` kiểm tra khoảng khối `10..12`; `BookCopyEntity` kiểm soát 5 trạng thái (`reserve()`, `releaseReservation()`, `markBorrowed()`, `returnWithCondition()`, `restoreFromDamaged()`).
- `BorrowRequestEntity`, `BorrowTransactionEntity` (`entities/borrowing.entity.ts`): xử lý `approve()`, `reject()`, `cancel(actorId)`, trả từng cuốn chống trả trùng (`BR-05`), gia hạn 2 bước (`requestRenewal()`, `approveRenewal()`, `rejectRenewal()`), và tự tính trạng thái phiếu khi các cuốn đã trả hoặc báo mất (`BR-07`).
- `LibraryPolicyEntity` (`entities/library-policy.entity.ts`): ánh xạ cấu hình mượn trả từ bảng `library_policies` cho `STUDENT` và `TEACHER` (`BR-08`).

### 3.2. Sơ đồ lớp miền nghiệp vụ (Class Diagram)

```mermaid
classDiagram
    class IBorrowerProfile {
        <<interface>>
        +getUserId() string
        +getPolicyGroup() BorrowerPolicyGroup
        +canBorrow() boolean
        +assertCanBorrow() void
        +getCardNumber() LibraryCardNumber
    }

    class UserEntity {
        -id: string
        -username: string
        -email: string
        -status: AccountStatus
        -failedLoginAttempts: number
        +recordFailedLogin(now: Date) void
        +recordSuccessfulLogin(now: Date) void
        +assertCanLogin(now: Date) void
    }

    class SchoolClassEntity {
        -id: string
        -academicYearId: string
        -name: string
        -gradeLevel: number
        +assertValidHighSchoolGrade(grade: number)$ void
    }

    class StudentEntity {
        -id: string
        -userId: string
        -studentCode: string
        -gradeLevel: number
        -academicYearActive: boolean
        -cardNumber: LibraryCardNumber
        -cardStatus: ReaderCardStatus
        +getPolicyGroup() BorrowerPolicyGroup
        +canBorrow() boolean
        +assertCanBorrow() void
    }

    class TeacherEntity {
        -id: string
        -userId: string
        -teacherCode: string
        -department: string
        -cardNumber: LibraryCardNumber
        -cardStatus: ReaderCardStatus
        +getPolicyGroup() BorrowerPolicyGroup
        +canBorrow() boolean
        +assertCanBorrow() void
    }

    class BookEntity {
        -id: string
        -title: string
        -isbn: string
        -recommendedGradeMin: number
        -recommendedGradeMax: number
        +validateGradeRange(min, max)$ void
    }

    class BookCopyEntity {
        -id: string
        -bookId: string
        -barcode: CopyBarcode
        -condition: PhysicalCondition
        -status: BookCopyStatus
        +reserve() void
        +releaseReservation() void
        +markBorrowed(allowReserved: boolean) void
        +returnWithCondition(condition: PhysicalCondition) void
        +restoreFromDamaged() void
    }

    class BorrowRequestEntity {
        -id: string
        -requestCode: string
        -requesterUserId: string
        -status: BorrowRequestStatus
        -items: BorrowRequestItemData[]
        +approve(reviewerId, copyMap, holdExpiresAt) void
        +reject(reviewerId, reason) void
        +cancel(actorUserId) void
    }

    class BorrowTransactionEntity {
        -id: string
        -transactionCode: string
        -borrowerUserId: string
        -dueDate: Date
        -renewCount: number
        -renewalRequestStatus: RenewalRequestStatus
        -status: BorrowTransactionStatus
        -items: BorrowItemData[]
        +returnItem(copyId, condition, at, librarianId, note, unitPrice) BorrowItemStatus
        +requestRenewal(actorUserId) void
        +approveRenewal(policy, hasWaitingRequest, note) void
        +rejectRenewal(note) void
        +markOverdue(now) void
    }

    class LibraryPolicyEntity {
        -targetGroup: BorrowerPolicyGroup
        -maxConcurrentBooks: number
        -defaultLoanDays: number
        -maxRenewals: number
        -renewalDays: number
        -reservationHoldDays: number
        -damageCompensationRate: number
    }

    UserEntity "1" --> "0..1" StudentEntity : profile
    UserEntity "1" --> "0..1" TeacherEntity : profile
    SchoolClassEntity "1" --> "*" StudentEntity : enrolls
    IBorrowerProfile <|.. StudentEntity
    IBorrowerProfile <|.. TeacherEntity
    BookEntity "1" *-- "*" BookCopyEntity : physical copies
    BorrowRequestEntity --> BorrowTransactionEntity : fulfills
    LibraryPolicyEntity --> BorrowTransactionEntity : governs
```

### 3.3. Áp dụng nguyên lý SOLID và Design Patterns

| Nguyên lý / Pattern | Cách cài đặt trong codebase | Vị trí mã nguồn |
| --- | --- | --- |
| Single Responsibility (SRP) | Controller nhận HTTP và kiểm tra Guard; `BorrowingService` điều phối use case; Entities giữ quy tắc chuyển trạng thái; Repository xử lý truy vấn Prisma; EventListeners ghi thông báo và AuditLog bất đồng bộ. | `backend/src/modules/*/*.controller.ts`, `*.service.ts`, `core/events/event-listeners.service.ts` |
| Open/Closed (OCP) | `IBorrowPolicyStrategy` và `IViolationPolicyStrategy` đọc hạn mức, quá hạn và bồi thường từ `LibraryPolicy` (`STUDENT`, `TEACHER`) mà không phải sửa nhánh điều kiện trong Service. | `backend/src/core/domain/strategies/` |
| Liskov Substitution (LSP) | `StudentEntity` và `TeacherEntity` cùng tuân thủ `IBorrowerProfile`, nên `BorrowingService` xử lý chung qua interface mà không cần kiểm tra `instanceof`. | `backend/src/core/domain/entities/academic.entity.ts` |
| Interface Segregation (ISP) | Tách 8 port interface nhỏ theo từng Aggregate: `IUserRepository`, `IAcademicRepository`, `IBookCatalogRepository`, `IBookCopyRepository`, `IBorrowRequestRepository`, `IBorrowTransactionRepository`, `IPolicyRepository`, `IUnitOfWork`. | `backend/src/core/domain/ports/repository.ports.ts` |
| Dependency Inversion (DIP) | Domain Core chỉ dùng interface thuần TypeScript; NestJS module inject adapter Prisma qua Symbol Token. | `backend/src/modules/*/repositories/*.ts`, `core/infrastructure/prisma-unit-of-work.ts` |
| Design Patterns | Áp dụng 5 pattern chính: Repository + UnitOfWork, Dependency Injection, Strategy (`BorrowPolicy`, `ViolationPolicy`, `NotificationChannel`), Factory (`DomainIdFactory`), và Observer (`@nestjs/event-emitter`). | `backend/src/core/` |

## 4. Vòng đời trạng thái và sơ đồ tuần tự

### 4.1. Ba máy trạng thái độc lập

Hệ thống tách 3 vòng đời trạng thái riêng cho `BorrowRequest`, `BorrowTransaction` và `BookCopy`:

```mermaid
stateDiagram-v2
    state "BorrowRequest (Yeu cau muon)" as REQ {
        [*] --> PENDING
        PENDING --> APPROVED : "Thu thu duyet & giu ban sao"
        PENDING --> REJECTED : "Thu thu tu choi (kem ly do)"
        PENDING --> CANCELLED : "HS/GV tu huy"
    }

    state "BorrowTransaction (Phieu muon)" as TX {
        [*] --> BORROWED
        BORROWED --> OVERDUE : "Qua dueDate"
        BORROWED --> RETURNED : "Da tra het sach"
        OVERDUE --> RETURNED : "Hoan tra sach qua han"
        BORROWED --> LOST : "Mat toan bo sach"
        OVERDUE --> LOST : "Mat toan bo sach"
    }

    state "BookCopy (Ban sao vat ly)" as COPY {
        [*] --> AVAILABLE
        AVAILABLE --> RESERVED : "Duyet BorrowRequest"
        RESERVED --> AVAILABLE : "Huy giu cho"
        AVAILABLE --> BORROWED : "Muon truc tiep"
        RESERVED --> BORROWED : "Giao sach theo phieu"
        BORROWED --> AVAILABLE : "Tra sach (GOOD / WORN)"
        BORROWED --> DAMAGED : "Tra hong (DAMAGED)"
        BORROWED --> LOST : "Bao mat (LOST)"
        DAMAGED --> AVAILABLE : "Phuc hoi ban sao"
    }
```

### 4.2. Sơ đồ tuần tự giao sách và chống mượn trùng (`UC-10`, `BR-03`, `BR-04`)

```mermaid
sequenceDiagram
    autonumber
    actor Lib as Thu thu (LIBRARIAN)
    participant UI as Circulation UI
    participant Ctrl as BorrowingController
    participant Svc as BorrowingService
    participant Policy as ConfigurableBorrowPolicy
    participant CopyRepo as BookCopyRepository
    participant TxRepo as BorrowTransactionRepository
    participant Bus as EventEmitter2

    Lib->>UI: Chon Giao sach (tu Request da duyet hoac ma CP-...)
    UI->>Ctrl: POST /api/borrowing/transactions/checkout
    Ctrl->>Svc: checkoutBooks(dto, librarian)
    Svc->>Policy: Kiem tra BR-01, BR-02, han muc & no qua han
    Policy-->>Svc: Hop le (tra ve LibraryPolicyEntity)
    Svc->>CopyRepo: findByIdsForUpdate(copyIds, tx) [SELECT FOR UPDATE]
    CopyRepo-->>Svc: BookCopyEntity[]
    Svc->>Svc: BookCopyEntity.markBorrowed() & BorrowTransactionEntity.create()
    Svc->>CopyRepo: save(copy, tx) [status = BORROWED]
    Svc->>TxRepo: save(txEntity, tx) [Partial UK chong trung]
    Svc->>Bus: emit CHECKOUT_CONFIRMED & AUDIT_RECORDED
    Svc-->>Ctrl: BorrowTransaction
    Ctrl-->>UI: 201 Created (BT-2026-XXXX)
```

## 5. Thiết kế cơ sở dữ liệu 3NF và sơ đồ ERD

Lược đồ [`backend/prisma/schema.prisma`](./backend/prisma/schema.prisma) có 22 bảng chuẩn 3NF và 10 enum. Các bảng danh mục/hồ sơ hỗ trợ soft delete qua `deleted_at`, còn các bảng lưu thông (`borrow_requests`, `borrow_transactions`, `borrow_items`) và `audit_logs` không cho phép xóa vật lý. Ở tầng PostgreSQL, Partial Unique Index `uq_borrow_items_active_copy` chặn vật lý tình trạng một `book_copy_id` nằm trong hai dòng `borrow_items` đang mở cùng lúc.

10 Enum trong Prisma schema: `UserStatus`, `ReaderCardStatus`, `BookCopyCondition`, `BookCopyStatus`, `BorrowRequestStatus`, `BorrowTransactionStatus`, `RenewalRequestStatus`, `BorrowItemStatus`, `PolicyTargetGroup` (`STUDENT`, `TEACHER`), `NotificationType`.

```mermaid
erDiagram
    users ||--o{ user_roles : "has"
    roles ||--o{ user_roles : "assigned_to"
    roles ||--o{ role_permissions : "grants"
    permissions ||--o{ role_permissions : "included_in"

    users ||--o| students : "student_profile"
    users ||--o| teachers : "teacher_profile"
    academic_years ||--o{ school_classes : "contains"
    school_classes ||--o{ students : "enrolls"
    teachers |o--o{ school_classes : "homeroom_of"

    categories |o--o{ categories : "parent_of"
    categories ||--o{ books : "classifies"
    publishers |o--o{ books : "publishes"
    books ||--o{ book_authors : "written_by"
    authors ||--o{ book_authors : "authored"
    books ||--o{ book_copies : "has_copies"

    users ||--o{ borrow_requests : "requests"
    borrow_requests ||--|{ borrow_request_items : "contains"
    books ||--o{ borrow_request_items : "requested_in"
    book_copies |o--o{ borrow_request_items : "reserved_for"

    users ||--o{ borrow_transactions : "borrows"
    borrow_requests |o--o| borrow_transactions : "fulfills"
    library_policies ||--o{ borrow_transactions : "governs"
    borrow_transactions ||--|{ borrow_items : "includes"
    book_copies ||--o{ borrow_items : "circulates_in"

    users ||--o{ notifications : "receives"
    users |o--o{ audit_logs : "performs"
```

## 6. Giao diện hệ thống thực tế

Các ảnh giao diện Next.js (`1440x900`) được chụp từ bản build production kết hợp dữ liệu mock API cho các màn hình THPT do máy local bị chặn kết nối cổng PostgreSQL 5432 tới NeonDB. Ảnh tài liệu OpenAPI Swagger (`/api/docs`) chụp trực tiếp từ backend NestJS chạy local.

### 6.1. Đăng nhập 4 vai trò và tổng quan quản trị

| Đăng nhập THPT | Dashboard tổng quan và biểu đồ BookCopy |
| :---: | :---: |
| ![Đăng nhập hệ thống THPT](./docs/images/01-login.png) | ![Dashboard tổng quan thư viện THPT](./docs/images/02-dashboard.png) |

### 6.2. Quản lý đầu sách (`Book`) và kho bản sao vật lý (`BookCopy`)

| Danh mục đầu sách THPT (Khối 10-12) | Kho bản sao vật lý (`BookCopy`) |
| :---: | :---: |
| ![Quản lý đầu sách THPT](./docs/images/03-catalog.png) | ![Kho bản sao vật lý BookCopy](./docs/images/04-inventory.png) |

### 6.3. Nghiệp vụ lưu thông quầy thủ thư

| Hàng chờ duyệt yêu cầu mượn | Quầy giao, trả từng cuốn và duyệt gia hạn |
| :---: | :---: |
| ![Hàng chờ duyệt yêu cầu mượn](./docs/images/05-borrow-requests.png) | ![Quầy giao trả và gia hạn 2 bước](./docs/images/06-circulation.png) |

### 6.4. Học vụ THPT, chính sách mượn trả và phân quyền RBAC

| Học vụ THPT (Năm học, Lớp 10-12, HS, GV) | Cấu hình chính sách (`STUDENT` và `TEACHER`) |
| :---: | :---: |
| ![Quản lý học vụ THPT Khối 10-12](./docs/images/07-academic.png) | ![Chính sách mượn trả THPT](./docs/images/08-policies.png) |

| Quản lý tài khoản và ma trận RBAC | OpenAPI Swagger (`/api/docs`) |
| :---: | :---: |
| ![Quản lý tài khoản và ma trận RBAC](./docs/images/09-users-rbac.png) | ![OpenAPI Swagger UI](./docs/images/12-swagger-api.png) |

### 6.5. Cổng tự phục vụ học sinh THPT và tra cứu sách

| Cổng thư viện học sinh THPT (Lớp 10A1) | Tra cứu và đặt mượn sách THPT (Khối 10-12) |
| :---: | :---: |
| ![Cổng thư viện học sinh THPT](./docs/images/10-portal-student.png) | ![Tra cứu và lọc sách THPT Khối 10-12](./docs/images/11-search-books.png) |

## 7. Cấu trúc mã nguồn và tài liệu thiết kế

```text
LMS_ThuVien/
├── README.md                               # Tài liệu tổng quan hệ thống
├── backend/
│   ├── api/index.js                        # Vercel Serverless entrypoint (sin1)
│   ├── prisma/
│   │   ├── schema.prisma                   # Lược đồ 3NF (22 bảng, 10 enum THPT)
│   │   ├── neon_thpt_migration.sql         # Script nâng cấp NeonDB từ bản trước lên THPT
│   │   ├── neon_school_lms_migration.sql   # Script DDL khởi tạo/di trú sang 22 bảng THPT
│   │   └── migrate-legacy-to-school-lms.ts # Script di trú dữ liệu cũ bằng CLI
│   └── src/
│       ├── core/domain/                    # Pure OOP: Entities, VOs, Strategies, Ports
│       ├── core/factories/                 # DomainIdFactory (BK, CP, BR, BT, HS, GV, AL, NT)
│       ├── core/events/                    # DomainEvents và EventListenersService
│       ├── core/infrastructure/            # PrismaUnitOfWork (Transaction + SKIP LOCKED)
│       └── modules/                        # 10 Modules: auth, users-rbac, academic, catalog,
│                                           # inventory, borrowing, policy, notifications, reports, audit
├── frontend/
│   └── src/
│       ├── app/                            # 22 Next.js App Router pages cho 4 vai trò THPT
│       ├── components/                     # AppShell, StatusBadge, ConfirmModal, Pagination
│       ├── context/                        # AuthContext, ToastContext
│       ├── services/api.ts                 # Centralized Axios Client
│       └── types/lms.ts                    # TypeScript Contracts đồng bộ Backend
└── docs/                                   # Tài liệu phân tích, UML, ERD, ADR và QA
```

Các file seed dữ liệu mẫu được cấu hình trong `.gitignore` và chỉ giữ trên máy phát triển, không đưa vào repository Git.

### Danh mục tài liệu chi tiết trong `docs/`

| Tài liệu | Nội dung |
| --- | --- |
| [`docs/requirements/requirements-and-use-cases.md`](./docs/requirements/requirements-and-use-cases.md) | Yêu cầu `FR-01`..`FR-07`, `BR-01`..`BR-10`, ma trận RBAC 4 tác nhân và Use Case Diagram THPT. |
| [`docs/uml/domain-model-and-class-diagram.md`](./docs/uml/domain-model-and-class-diagram.md) | Mô hình OOA, Composition over Inheritance (`IBorrowerProfile`), phân tích SOLID, Design Patterns và Class Diagram. |
| [`docs/uml/sequence-diagrams.md`](./docs/uml/sequence-diagrams.md) | 7 Mermaid Sequence Diagrams cho đăng nhập, tra cứu, gửi yêu cầu, duyệt giữ chỗ, giao, trả và gia hạn 2 bước. |
| [`docs/database/database-design-and-erd.md`](./docs/database/database-design-and-erd.md) | Đặc tả 3NF (22 bảng, 10 enum), Partial Unique Index, chiến lược index NeonDB và quy trình di trú. |
| [`docs/architecture/architecture-and-components.md`](./docs/architecture/architecture-and-components.md) | Kiến trúc 4 tầng DIP, Component Diagram, thiết kế UX 4 vai trò THPT và Deployment Diagram. |
| [`docs/adr/0004-school-lms-domain-redesign.md`](./docs/adr/0004-school-lms-domain-redesign.md) | ADR ghi nhận quyết định tách 22 bảng, tinh giản Supplier, gia hạn 2 bước và thu gọn về THPT Khối 10-12. |
| [`docs/guides/deployment-and-demo-guide.md`](./docs/guides/deployment-and-demo-guide.md) | Hướng dẫn biến môi trường Vercel `sin1`, thao tác Neon SQL Editor và kịch bản demo 5 phút. |
| [`docs/qa/test-report.md`](./docs/qa/test-report.md) | Chi tiết kết quả 8 Jest suites, 23 kiểm thử và danh mục route Frontend. |

## 8. Kết quả kiểm thử và biên dịch

| Cổng kiểm tra | Lệnh thực thi | Kết quả | Chi tiết |
| --- | --- | :---: | --- |
| Prisma Schema | `cd backend; npx prisma validate` | PASS | Hợp lệ 22 bảng và 10 enum trong `prisma/schema.prisma`. |
| Backend Build | `cd backend; npm run build` | PASS | Tạo Prisma Client v6.19.3 và biên dịch NestJS 11 (`nest build`). |
| Jest Suites | `cd backend; npm test` | PASS | 8/8 suites, 23/23 tests pass (Factory, giới hạn khối `10..12`, máy trạng thái, chính sách `STUDENT`/`TEACHER`, khóa tài khoản, chống mượn khi quá hạn, gia hạn 2 bước, bulk import, Supertest RBAC `403`). |
| Frontend Build | `cd frontend; npm run build` | PASS | Biên dịch 22 App Router routes (`Generating static pages (24/24)`), không lỗi ESLint hay TypeScript. |

## 9. Cài đặt, nâng cấp NeonDB và kiểm thử 4 vai trò

### 9.1. Nâng cấp NeonDB lên THPT qua Neon SQL Editor

Nếu cơ sở dữ liệu NeonDB đang ở bản School LMS trước đó (còn `EducationLevel`, `PRIMARY_STUDENT`, `SECONDARY_STUDENT`), mở Neon Console -> SQL Editor, chạy [`backend/prisma/neon_thpt_migration.sql`](./backend/prisma/neon_thpt_migration.sql) để hợp nhất giao dịch sang chính sách `STUDENT`, cập nhật enum `PolicyTargetGroup` thành `('STUDENT', 'TEACHER')`, chuyển các lớp về Khối `10..12` và xóa cột `education_level`.

Nếu khởi tạo CSDL mới, chạy [`backend/prisma/neon_school_lms_migration.sql`](./backend/prisma/neon_school_lms_migration.sql) để tạo 22 bảng và 10 enum, sau đó nạp dữ liệu bằng script seed nội bộ trên máy local.

### 9.2. Chạy cục bộ trên Windows PowerShell

```powershell
# Backend API (http://localhost:4000/api và Swagger http://localhost:4000/api/docs)
cd backend
npm install
npm run prisma:generate
npm run build
npm test
npm run start:dev

# Frontend Web App (http://localhost:3000)
cd frontend
npm install
npm run build
npm run dev
```

### 9.3. Tài khoản mẫu cho 4 vai trò THPT

| Vai trò | Email đăng nhập | Mật khẩu | Phạm vi kiểm thử |
| --- | --- | --- | --- |
| Quản trị viên (`ADMIN`) | `admin@schoollib.vn` | `admin123` | Học vụ (`/academic`), Import HS theo lớp 10-12, Chính sách (`/policies`), RBAC (`/users`), Audit Log |
| Thủ thư (`LIBRARIAN`) | `librarian@schoollib.vn` | `123456` | Đầu sách (`/catalog`), Kho bản sao (`/inventory`), Duyệt mượn (`/borrow-requests`), Quầy (`/circulation`) |
| Giáo viên (`TEACHER`) | `teacher@schoollib.vn` | `123456` | Cổng giáo viên (`/portal/teacher`), Tra cứu học liệu, Gửi yêu cầu mượn và xin gia hạn |
| Học sinh Lớp 10A1 (`STUDENT`) | `student.10a1@schoollib.vn` | `123456` | Cổng học sinh THPT (`/portal/student`), Lọc sách Khối 10-12 (`/search`), Đặt mượn và Gia hạn |
| Học sinh Lớp 12A1 (`STUDENT`) | `student.12a1@schoollib.vn` | `123456` | Tài khoản học sinh Khối 12 dùng kiểm thử trường hợp quá hạn và gia hạn |
