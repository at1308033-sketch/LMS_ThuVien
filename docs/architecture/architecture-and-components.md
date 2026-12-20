# Kiến trúc phần mềm, thành phần hệ thống và lộ trình triển khai

> [!NOTE]
> Tài liệu đặc tả kiến trúc cho High School Library Management System (THPT Khối 10, 11, 12), đồng bộ với mã nguồn trong `backend/` và `frontend/`. Định hướng nghiệp vụ kế thừa từ [requirements-and-use-cases.md](../requirements/requirements-and-use-cases.md) và [OOAD_ARCHITECTURE.md](../OOAD_ARCHITECTURE.md).

## 1. Chiến lược kiến trúc: Modular Monolith, Layered Architecture và Pure OOP

### 1.1. Tổng quan chuyển đổi sang trường THPT

Hệ thống tách thành 2 ứng dụng độc lập (`backend/` dùng NestJS 11 + Prisma 6 và `frontend/` dùng Next.js 15 App Router), triển khai trên Dual Vercel (`sin1` Singapore) kết nối NeonDB. So với nền tảng ban đầu (13 module thư viện công cộng), bản hiện hành tập trung vào trường THPT (Khối 10-12) với 4 tác nhân (`Administrator`, `Librarian`, `Teacher`, `Student`), 10 bounded modules và 3 vòng đời trạng thái độc lập:

| Tiêu chí | Nền tảng ban đầu | Kiến trúc hiện hành (Trường THPT) |
| --- | --- | --- |
| Phong cách triển khai | Modular Monolith (`AppModule` 13 modules) và Next.js App Router | Modular Monolith 10 bounded modules cho THPT và Next.js App Router phân vai |
| Tách lớp trong module | Controller + Service, nhiều service gọi thẳng `PrismaService` | Kiến trúc 4 tầng (Presentation, Business Logic/Domain, Data Access, Infrastructure) theo Dependency Inversion |
| Độ thuần khiết Domain Core | State, Strategy và Repository vẫn import `@prisma/client` và `@nestjs/common` | Domain Entities, Policy Strategies và Repository Ports viết bằng TypeScript thuần, không import `@nestjs/*` hay `@prisma/client` |
| Giao dịch liên miền | `PrismaService.$transaction` gọi trực tiếp trong `LoansService` | `BorrowingService` điều phối qua `IUnitOfWork` (`PrismaUnitOfWork`), giữ ACID giữa `BorrowRequest`, `BorrowTransaction` và `BookCopy` |
| Phân quyền và giao diện | `ADMIN`, `LIBRARIAN` dùng `AppShell`; `READER` dùng `/portal` | 4 vai trò RBAC (`JwtAuthGuard`, `RolesGuard`, `@PermissionsRequired`); Frontend phân tách màn hình cho Học sinh THPT (Khối 10-12), Giáo viên, Thủ thư và Quản trị viên |

### 1.2. Lý do chọn Modular Monolith kết hợp Pure OOP

1. Giữ ranh giới nghiệp vụ rõ: mỗi miền (`Catalog`, `Inventory`, `Borrowing`, `Academic`, `Policy`, `Auth/RBAC`, `Notifications`, `Reports`, `Audit`) có Entity, Use Case Service và Repository riêng. Các module giao tiếp qua Service công khai hoặc sự kiện `EventEmitter2` thay vì truy vấn chéo bảng của nhau.
2. Đảm bảo giao dịch cục bộ (ACID) giữa kho và lưu thông: các nghiệp vụ như duyệt giữ chỗ (`UC-09`), giao sách (`UC-10`) và trả sách (`UC-11`) cập nhật đồng thời `BorrowRequest`, `BorrowTransaction`, `BorrowItem` và `BookCopy` (`BR-03`, `BR-04`, `BR-07`). Nhờ chạy chung một PostgreSQL (NeonDB) trong Modular Monolith, Prisma thực thi transaction cục bộ trực tiếp mà không phải dựng Saga phân tán.
3. Giảm độ trễ và chi phí vận hành trên Vercel Serverless: quy mô một trường THPT không cần tách thành microservices (vốn tăng độ trễ mạng nội bộ, cần service discovery và nhân đôi kiểm thử tích hợp).
4. Tách biệt để kiểm thử đơn vị nhanh: Pure OOP ở tầng Domain giúp kiểm thử các quy tắc (`BR-01` đến `BR-10`), máy trạng thái và chiến lược chính sách bằng Jest trong vài mili-giây mà không cần CSDL thật hay NestJS DI container.

## 2. Kiến trúc 4 tầng và hướng phụ thuộc (DIP)

### 2.1. Sơ đồ hướng phụ thuộc

Mọi module Backend tuân theo Dependency Inversion Principle (DIP): Presentation và Data Access phụ thuộc vào Business Logic / Domain Core; tầng Domain không phụ thuộc ngược ra tầng ngoài.

```mermaid
flowchart LR
    subgraph PRES["1. Presentation Layer"]
        CTRL["Controllers (HTTP Routing, Swagger)"]
        DTO["Request / Response DTOs (class-validator)"]
        GUARD["JwtAuthGuard, RolesGuard, PermissionGuard"]
        PIPE["ValidationPipe & Global Exception Filters"]
    end

    subgraph BIZ["2. Business Logic / Domain Layer (Pure TypeScript)"]
        APPSVC["Application Services & Use Cases"]
        ENT["Domain Entities & Value Objects"]
        RULES["Business Rules & State Machines"]
        STRAT["Policy Strategies (Borrowing, Violation/Fine, Notification)"]
        PORT["Repository Interfaces & UnitOfWork Port"]
        EVCONTRACT["Domain Event Contracts"]
    end

    subgraph DATA["3. Data Access Layer"]
        PRISMAREP["Prisma Repository Implementations"]
        MAPPER["Data Mappers (Domain Entity <-> Prisma Record)"]
        UOWIMPL["Prisma UnitOfWork Adapter"]
    end

    subgraph INFRA["4. Infrastructure Layer"]
        PRISMASVC["NeonDB PrismaService"]
        JWTMOD["JwtModule & Password Hasher"]
        EVBUS["EventEmitter2 Bus"]
        MAILER["SMTP Mailer (Nodemailer)"]
    end

    CTRL --> DTO
    CTRL --> GUARD
    CTRL --> APPSVC
    PIPE -.-> CTRL

    APPSVC --> ENT
    APPSVC --> RULES
    APPSVC --> STRAT
    APPSVC --> PORT
    APPSVC --> EVCONTRACT

    PRISMAREP --> PORT
    PRISMAREP --> MAPPER
    MAPPER --> ENT
    UOWIMPL --> PORT

    PRISMAREP --> PRISMASVC
    UOWIMPL --> PRISMASVC
    GUARD --> JWTMOD
    APPSVC -.-> EVBUS
    EVBUS -.-> MAILER
```

### 2.2. Quy tắc độc lập của từng tầng

1. Tầng Presentation (`*.controller.ts`, `dto/*.ts`, `guards/*.ts`): nhận HTTP request, kiểm tra DTO qua `ValidationPipe`, kiểm tra JWT và quyền qua `JwtAuthGuard` + `RolesGuard`, rồi gọi Service và trả dữ liệu. Controller không chứa logic tính hạn mức mượn hay chuyển trạng thái sách.
2. Tầng Business Logic / Domain Core (`core/domain/`): các Domain Entity, Value Object, Strategy, Domain Exception và Repository Interface viết bằng TypeScript thuần, không import `@nestjs/*`, Express hay `@prisma/client`. Vi phạm nghiệp vụ ném ra `DomainException`, sau đó `DomainExceptionFilter` chuyển thành HTTP `400`, `403`, `404` hoặc `409`.
3. Tầng Data Access (`repositories/`): cài đặt các port interface bằng `PrismaService`, ánh xạ giữa bản ghi Prisma và Domain Entity.
4. Tầng Infrastructure (`prisma/`, `auth/`, `events/`, `notifications/`): cung cấp kết nối PostgreSQL qua `PrismaService`, ký JWT (`Passport` + `@nestjs/jwt`), băm mật khẩu (`bcryptjs`), event bus `@nestjs/event-emitter` và gửi email SMTP (`nodemailer`).

### 2.3. Tái cấu trúc từ giai đoạn đầu sang kiến trúc 4 tầng

Bảng đối chiếu các điểm đã tái cấu trúc từ giai đoạn khởi thủy sang kiến trúc 4 tầng hiện tại:

| Điểm rò rỉ ban đầu | Vấn đề trước đây | Cách giải quyết hiện tại |
| --- | --- | --- |
| Interface repository ở `books/` và `readers/` | Import trực tiếp `Book`, `Reader`, `Prisma.BookUncheckedCreateInput` từ `@prisma/client`. | Thay bằng Domain Entity (`BookEntity`, `BookCopyEntity`, `StudentEntity`, `TeacherEntity`) và interface port thuần TS ở `core/domain/ports/`. |
| Lớp state ở `core/states/` | Import `BookStatus`, `LoanStatus` từ `@prisma/client` và ném `BadRequestException` của NestJS. | Đưa chuyển trạng thái trực tiếp vào Domain Entity trong `core/domain/entities/` cùng enum thuần TS và `DomainException`. |
| Strategy mượn và phạt ban đầu | Gắn `@Injectable()`, import `ReaderType` từ Prisma và hardcode số ngày mượn/tiền phạt. | Tách thành Domain Strategy đọc cấu hình `LibraryPolicyEntity` từ `PolicyModule` theo nhóm đối tượng (`STUDENT`, `TEACHER`). |
| `LoansService` và `RolesGuard` cũ | `LoansService` gọi thẳng `PrismaService`; `RolesGuard` chỉ kiểm tra role thô `ADMIN`/`LIBRARIAN`. | Chuyển truy vấn sang Prisma Repositories + `PrismaUnitOfWork`; bổ sung kiểm tra quyền chi tiết `@PermissionsRequired(...)` cho cả 4 tác nhân. |

## 3. Biểu đồ thành phần (Component Diagram)

### 3.1. Kiến trúc thành phần toàn hệ thống

```mermaid
flowchart TB
    subgraph FE["Next.js 15 Frontend Web App (frontend/, Vercel sin1)"]
        subgraph FE_LAYOUT["Layout & Role Navigation"]
            L_ADMIN["AdminLayout<br/>(Quan tri he thong)"]
            L_LIB["LibrarianLayout<br/>(Quay tac nghiep Thu thu)"]
            L_TEACH["TeacherPortal<br/>(Cong Giao vien)"]
            L_STUD["StudentPortal<br/>(Cong Hoc sinh THPT 10-12)"]
        end

        subgraph FE_VIEWS["Feature Views"]
            V_CAT["CatalogUI<br/>(Tra cuu & Dau sach)"]
            V_INV["InventoryUI<br/>(Quan ly BookCopy & Ke sach)"]
            V_CIRC["CirculationUI<br/>(Yeu cau, Giao/Tra, Gia han, Qua han)"]
            V_ACAD["AcademicUI<br/>(Nam hoc, Khoi, Lop, HS, GV)"]
            V_POL["PolicyUserUI<br/>(LibraryPolicy, User & RBAC)"]
            V_REP["ReportDashboard<br/>(Thong ke, Thong bao, AuditLog)"]
        end

        subgraph FE_SHARED["Shared Frontend Infrastructure"]
            AUTHCTX["AuthContext<br/>(Session State & Role Routing)"]
            APICLIENT["Centralized ApiClient<br/>(Axios + JWT Interceptor)"]
        end

        FE_LAYOUT --> FE_VIEWS
        FE_VIEWS --> AUTHCTX
        FE_VIEWS --> APICLIENT
        AUTHCTX --> APICLIENT
    end

    subgraph BE["NestJS 11 Modular Monolith API (backend/, Vercel sin1)"]
        subgraph BE_PIPE["Cross-Cutting Pipeline"]
            G_JWT["JwtAuthGuard"]
            G_RBAC["PermissionGuard & RolesGuard"]
            P_VAL["ValidationPipe & ExceptionFilters"]
        end

        subgraph BE_MODS["10 Bounded Feature Modules"]
            M_AUTH["AuthModule"]
            M_RBAC["UsersRbacModule"]
            M_ACAD["AcademicModule<br/>(AcademicYear, Grade, Class, Student, Teacher)"]
            M_CAT["CatalogModule<br/>(Book, Author, Publisher, Category)"]
            M_INV["InventoryModule<br/>(BookCopy & Physical Condition)"]
            M_BORROW["BorrowingModule<br/>(BorrowRequest, BorrowTransaction, BorrowItem)"]
            M_POL["PolicyModule<br/>(LibraryPolicy Config)"]
            M_NOTIF["NotificationsModule"]
            M_REP["ReportsModule"]
            M_AUDIT["AuditModule"]
        end

        subgraph BE_CORE["Core Domain Kernel (Pure OOP TypeScript)"]
            C_ENT["Domain Entities<br/>(Book, BookCopy, BorrowRequest, BorrowTransaction, Student, Teacher)"]
            C_STATE["State Machines<br/>(BorrowRequestState, BorrowTransactionState, BookCopyState)"]
            C_STRAT["Policy Strategies<br/>(BorrowingPolicy, ViolationPolicy, NotificationChannel)"]
            C_EV["Domain Event Contracts & DomainIdFactory"]
        end

        BE_PIPE --> BE_MODS
        BE_MODS --> BE_CORE
        M_BORROW --> M_INV
        M_BORROW --> M_POL
        M_BORROW --> M_ACAD
        M_INV --> M_CAT
        M_ACAD --> M_RBAC
    end

    subgraph DATA_EXT["Data & External Systems"]
        PRISMA["Prisma ORM Layer<br/>(PrismaService, Repositories, Mappers, UoW)"]
        NEON[("PostgreSQL<br/>NeonDB ap-southeast-1 Singapore")]
        EVBUS["EventEmitter2 Bus"]
        CHANNEL["InApp / Email Channel<br/>(Nodemailer SMTP Relay)"]
        AUDITLIST["AuditInterceptor / Listener"]
    end

    APICLIENT -->|HTTPS REST JSON + Bearer JWT| G_JWT
    BE_MODS --> PRISMA
    PRISMA --> NEON
    M_BORROW -.->|Emit Domain Events| EVBUS
    M_INV -.->|Emit Domain Events| EVBUS
    M_ACAD -.->|Emit Domain Events| EVBUS
    M_RBAC -.->|Emit Domain Events| EVBUS
    EVBUS --> CHANNEL
    EVBUS --> AUDITLIST
    CHANNEL --> M_NOTIF
    AUDITLIST --> M_AUDIT
```

### 3.2. Phân chia 10 module Backend hiện tại

| Module hiện tại | Nguồn ban đầu (`backend/src/modules/`) | Trách nhiệm |
| --- | --- | --- |
| `AuthModule` | `auth` | Đăng nhập JWT stateless, kiểm tra `User.status === ACTIVE` (`BR-01`), đổi mật khẩu, xem hồ sơ (`UC-01`). |
| `UsersRbacModule` | `users` + phần phân quyền của `auth` | Quản lý `User`, `Role`, `Permission`, `UserRole`, `RolePermission`, khóa/mở tài khoản (`UC-02`). |
| `AcademicModule` | `readers` (thiết kế lại) | Quản lý `AcademicYear`, `SchoolClass` (Khối 10, 11, 12 THPT), hồ sơ `Student` (gồm bulk import) và `Teacher` (`UC-03`, `BR-02`). |
| `CatalogModule` | `books` (phần thông tin đầu sách) | Quản lý đầu sách (`Book`), `Author`, `BookAuthor`, `Publisher`, `Category` (`UC-05`), tách khỏi bản sao vật lý. |
| `InventoryModule` | `books` (tách mới) | Quản lý từng `BookCopy` (`copyCode`, kệ sách, tình trạng `GOOD`/`WORN`/`DAMAGED`/`LOST` và 5 trạng thái lưu thông) (`UC-06`). |
| `BorrowingModule` | `loans` + `reservations` + `fines` + `portal` | Điều phối `BorrowRequest` (`UC-08`, `UC-09`), `BorrowTransaction` + `BorrowItem` (`UC-10`, `UC-11`), gia hạn 2 bước (`UC-12`), quá hạn và hỏng/mất (`UC-13`). |
| `PolicyModule` | Hardcode cũ trong `core/strategies/` | Lưu và cung cấp `LibraryPolicy` động cho `STUDENT` và `TEACHER` (`UC-04`, `BR-08`). |
| `NotificationsModule` | `notifications` | Lưu thông báo In-App và điều phối `NotificationChannelStrategy` (In-App + SMTP Email) khi có sự kiện mượn/trả/quá hạn (`UC-15`). |
| `ReportsModule` | `reports` | Thống kê đầu sách, bản sao khả dụng, lượt mượn và danh sách quá hạn (`UC-14`). |
| `AuditModule` | `audit-logs` + `system` | Ghi nhận `AuditLog` qua event listener (`BR-10`), tra cứu nhật ký và xuất dữ liệu hệ thống (chỉ Administrator). |

## 4. Kiến trúc Frontend theo 4 vai trò THPT

### 4.1. Phân tách giao diện và tuyến đường

Frontend trên `frontend/src/app/` chia màn hình làm việc theo vai trò đọc từ `AuthContext`:

| Vai trò | Layout và route | Đặc thù giao diện (UX) | Chức năng truy cập |
| --- | --- | --- | --- |
| Học sinh THPT (Khối 10, 11, 12) | `AppShell` (`/portal/student`, `/search`) | Bộ lọc theo nhan đề, tác giả, thể loại, khối lớp khuyến nghị 10-12 và tình trạng còn sách; xem số bản sao `Available`, hạn trả và số lượt gia hạn còn lại. | Tra cứu sách (`UC-07`), gửi/hủy yêu cầu mượn (`UC-08`), xin gia hạn (`UC-12`), đọc thông báo (`UC-15`). |
| Giáo viên (`TEACHER`) | `AppShell` (`/portal/teacher`, `/search`) | Tra cứu học liệu giảng dạy theo tổ bộ môn, xem hạn mức riêng của Giáo viên (8 cuốn, 30 ngày) và trạng thái yêu cầu. | Tra cứu (`UC-07`), gửi/hủy yêu cầu mượn (`UC-08`), xin gia hạn (`UC-12`), theo dõi thông báo (`UC-15`). |
| Thủ thư (`LIBRARIAN`) | `AppShell` (`/dashboard`, `/catalog`, `/inventory`, `/borrow-requests`, `/circulation`, `/reports`) | Quản lý danh sách `BorrowRequest` chờ duyệt giữ chỗ, giao sách trực tiếp hoặc theo phiếu đã duyệt, duyệt gia hạn 2 bước và xác nhận trả/hỏng/mất. | Quản lý `Book` và `BookCopy` (`UC-05`, `UC-06`), duyệt yêu cầu (`UC-09`), giao/trả/gia hạn/quá hạn (`UC-10`..`UC-13`), xem báo cáo (`UC-14`). |
| Quản trị viên (`ADMIN`) | `AppShell` (`/academic`, `/policies`, `/users`, `/audit-log`, `/reports`) | Quản lý Năm học -> Lớp THPT (Khối 10-12) -> Học sinh (tạo/import hàng loạt) và Giáo viên; chỉnh `LibraryPolicy` (`STUDENT`, `TEACHER`), ma trận RBAC và `AuditLog`. | Quản lý User/RBAC (`UC-02`), Học vụ (`UC-03`), Chính sách (`UC-04`), Báo cáo (`UC-14`), Audit Log. |

### 4.2. Ranh giới bảo mật giữa Frontend và Backend

`AuthContext` (`frontend/src/context/AuthContext.tsx`) đọc vai trò và `permissions` từ JWT/phiên đăng nhập để điều hướng và ẩn mục menu không thuộc thẩm quyền, nhưng việc kiểm soát hiển thị này chỉ phục vụ trải nghiệm người dùng. Mọi request đi qua instance Axios tập trung tại `frontend/src/services/api.ts` (tự động gắn header `Authorization: Bearer <token>` và chuyển về `/login` khi gặp HTTP `401`). Nếu người dùng gọi thẳng API của Thủ thư hoặc Quản trị viên bằng token Học sinh/Giáo viên, `JwtAuthGuard` và `RolesGuard` ở Backend trả về `403 Forbidden`, đồng thời service kiểm tra quyền sở hữu bản ghi trước khi thao tác (`BR-09`).

## 5. Biểu đồ triển khai (Deployment Diagram)

Hệ thống chạy theo mô hình Dual Vercel Serverless tại Singapore (`sin1`) nối tới NeonDB PostgreSQL (`ap-southeast-1` Singapore), cấu hình trong `backend/vercel.json`, `frontend/vercel.json`, `backend/api/index.js` và `backend/src/app.setup.ts`.

```mermaid
flowchart LR
    subgraph CLIENT["Client Tier (Truong THPT Khoi 10-12)"]
        B_STUD["Browser Desktop / Tablet<br/>(Hoc sinh THPT)"]
        B_STAFF["Browser Desktop<br/>(Giao vien, Thu thu, Admin)"]
    end

    subgraph VERCEL_FE["Vercel Frontend Deployment (sin1 - Singapore)"]
        CDN["Vercel Edge CDN<br/>(Static Assets & Route Caching)"]
        NEXT["Next.js 15 App Router<br/>(frontend/vercel.json: regions sin1)"]
    end

    subgraph VERCEL_BE["Vercel Backend Deployment (sin1 - Singapore)"]
        ENTRY["Serverless Entry<br/>(backend/api/index.js, maxDuration: 30s)"]
        NEST["NestJS 11 Express Adapter<br/>(cached getVercelServer() trong app.setup.ts)"]
        PRISMA_RT["Prisma Client Runtime<br/>(binaryTargets: rhel-openssl-3.0.x)"]
    end

    subgraph NEON["NeonDB Cloud (ap-southeast-1 - Singapore)"]
        POOLER["PgBouncer Connection Pooler<br/>(DATABASE_URL - TLS)"]
        PG[("Managed PostgreSQL<br/>(School LMS Schema)")]
        DIRECT["Direct Endpoint<br/>(DIRECT_URL - Prisma Migrate)"]
    end

    subgraph EXT["External Service"]
        SMTP["SMTP Email Relay<br/>(Nodemailer via SMTP_HOST)"]
    end

    B_STUD -->|HTTPS| CDN
    B_STAFF -->|HTTPS| CDN
    CDN --> NEXT
    B_STUD -->|HTTPS REST JSON + JWT| ENTRY
    B_STAFF -->|HTTPS REST JSON + JWT| ENTRY
    NEXT -.->|NEXT_PUBLIC_API_BASE_URL| ENTRY
    ENTRY --> NEST
    NEST --> PRISMA_RT
    PRISMA_RT -->|TLS Pool Connection| POOLER
    POOLER --> PG
    DIRECT -.->|Schema Migration CLI| PG
    NEST -.->|TLS SMTP| SMTP
```

Cấu hình triển khai giữ 4 điểm kỹ thuật sau:

1. Tái sử dụng server instance khi warm start: `backend/src/app.setup.ts` cache đối tượng Express (`cachedServer`) giữa các lần gọi Serverless; `PrismaService` dùng lazy connection trong `onModuleInit()` để endpoint `/api/health` không bị chặn nếu CSDL đang khởi động.
2. Xác thực stateless không giữ session trên RAM container (theo [0002-stateless-jwt-rbac-vercel-sin1.md](../adr/0002-stateless-jwt-rbac-vercel-sin1.md)), trong khi nghiệp vụ mượn trả vẫn kiểm tra trạng thái tài khoản (`ACTIVE`/`LOCKED`) từ NeonDB (`BR-01`).
3. Đóng gói Prisma binary tương thích Linux Serverless: `backend/prisma/schema.prisma` khai báo `binaryTargets = ["native", "rhel-openssl-3.0.x"]`, còn `backend/vercel.json` cấu hình `includeFiles: "{dist/**,node_modules/.prisma/**}"` và `buildCommand: "npx prisma generate && npm run build:nest"`.
4. Phân tách `DATABASE_URL` (pooled connection cho runtime Serverless) và `DIRECT_URL` (kết nối trực tiếp cho `prisma db push` / migration).

## 6. Cấu trúc thư mục và lộ trình thực hiện

### 6.1. Lựa chọn `backend/` + `frontend/` thay cho `apps/api` + `apps/web`

Tài liệu định hướng ban đầu minh họa cấu trúc `apps/api` và `apps/web`, nhưng workspace hiện tại giữ nguyên `backend/` và `frontend/` để phù hợp với 2 dự án Vercel đang chạy và quy chuẩn [folder-structure.md](../../.agents/rules/folder-structure.md):

| Tiêu chí | Giữ `backend/` + `frontend/` (Đã chọn) | Chuyển sang `apps/api` + `apps/web` |
| --- | --- | --- |
| Cấu hình Vercel (`sin1`) | Dùng trực tiếp Root Directory, `backend/vercel.json` và `frontend/vercel.json` hiện có. | Phải đổi Root Directory trên Vercel, sửa đường dẫn build và `includeFiles`. |
| Tính tương thích quy chuẩn | Khớp với `.agents/rules/folder-structure.md` và tài liệu hệ thống. | Phải sửa toàn bộ đường dẫn trong rules, skills và docs. |
| Áp dụng kiến trúc 4 tầng | Đáp ứng đầy đủ ngay trong `backend/src/` qua `core/domain/` và `modules/`. | Không khác về bản chất phân lớp. |
| Chia sẻ kiểu dữ liệu | Tách build độc lập giữa Next.js (`frontend/src/types/`) và NestJS DTO. | Thuận tiện dùng shared package nếu nâng cấp sang monorepo đa app. |

### 6.2. Cấu trúc thư mục thực tế

```text
LMS_ThuVien/
├── backend/
│   ├── api/index.js                        # Vercel serverless entry
│   ├── prisma/schema.prisma                # Lược đồ 22 bảng, 10 enum THPT
│   └── src/
│       ├── core/
│       │   ├── domain/                     # Entities, VOs, Strategies, DomainException, Ports
│       │   ├── factories/                  # DomainIdFactory (BK, CP, BR, BT, HS, GV, AL, NT)
│       │   ├── events/                     # Domain event contracts & EventListenersService
│       │   ├── filters/                    # DomainExceptionFilter & PrismaExceptionFilter
│       │   └── infrastructure/             # PrismaUnitOfWork adapter
│       └── modules/
│           ├── auth/                       # JWT, Login, Profile, Password
│           ├── users-rbac/                 # User, Role, Permission, PermissionGuard
│           ├── academic/                   # AcademicYear, SchoolClass (10-12), Student, Teacher
│           ├── catalog/                    # Book, Author, Publisher, Category
│           ├── inventory/                  # BookCopy, copyCode, physicalCondition, status
│           ├── borrowing/                  # BorrowRequest, BorrowTransaction, BorrowItem, Renewal, Overdue
│           ├── policy/                     # LibraryPolicy dynamic config per target group
│           ├── notifications/              # InApp + Email notification dispatching
│           ├── reports/                    # Dashboard KPIs, Top Books, Overdue Reports
│           └── audit/                      # AuditLog query & snapshot
└── frontend/
    └── src/
        ├── app/
        │   ├── login/                      # Đăng nhập cho 4 vai trò
        │   ├── portal/student/             # Cổng tự phục vụ Học sinh THPT
        │   ├── portal/teacher/             # Cổng tự phục vụ Giáo viên
        │   ├── search/                     # Tra cứu & Đặt mượn (lọc khối 10-12 THPT)
        │   ├── catalog/ & inventory/       # Quầy Thủ thư: Đầu sách & Bản sao
        │   ├── borrow-requests/ & circulation/ # Duyệt mượn, Giao/Trả, Gia hạn
        │   └── academic/, policies/, users/, reports/, audit-log/ # Quản trị
        ├── components/                     # AppShell, StatusBadge, ConfirmModal, ErrorState
        ├── context/AuthContext.tsx         # Lưu session, role, permissions, className/gradeLevel
        ├── services/api.ts                 # Centralized Axios client
        └── types/lms.ts                    # TypeScript domain contracts đồng bộ API
```

### 6.3. Tổng kết các giai đoạn đã triển khai và kiểm chứng

| Giai đoạn | Phạm vi công việc đã hoàn thành | Cổng kiểm chứng |
| --- | --- | --- |
| Phase 5A (Schema & Pure Domain Core) | Xây dựng 22 bảng và 10 enum THPT trong `backend/prisma/schema.prisma`, viết `core/domain/` thuần TypeScript (Entities, Value Objects, Strategies, `DomainException`, Ports). | `npx prisma validate`, `npm run build`, Jest unit tests OOP pass. |
| Phase 5B (Identity, RBAC, Academic & Policy) | Triển khai `AuthModule`, `UsersRbacModule`, `AcademicModule` (Khối 10-12 + bulk import) và `PolicyModule` (`STUDENT`, `TEACHER`). | Unit & Supertest integration tests kiểm chứng `BR-01`, `BR-02`, `BR-08`, `BR-09`. |
| Phase 5C (Catalog & BookCopy Inventory) | Tách `CatalogModule` (lọc khối 10-12) và `InventoryModule` (`BookCopy`, `copyCode` và 5 trạng thái độc lập). | Kiểm chứng đếm bản `AVAILABLE` độc lập với số đầu sách (`FR-03.2`). |
| Phase 5D (Borrowing, Notifications, Reports & Audit) | Triển khai `BorrowingModule` qua `PrismaUnitOfWork` cho luồng `BorrowRequest` -> `BorrowTransaction` -> `BookCopy`, trả lẻ từng cuốn, gia hạn 2 bước có thủ thư duyệt, quét quá hạn/hỏng/mất và phát sự kiện tới `NotificationsModule` / `AuditModule`. | Unit tests chống trả trùng (`BR-05`), chặn quá hạn, duyệt giữ chỗ và gia hạn 2 bước. |
| Phase 6 (Next.js 15 Frontend THPT) | Đồng bộ `types/lms.ts`, `api.ts`, `AppShell` và các trang `/portal/student`, `/portal/teacher`, `/search`, `/academic`, `/catalog`, `/inventory`, `/borrow-requests`, `/circulation`, `/policies`, `/users`. | `cd frontend; npm run build` thành công (`24/24` build entries). |
| Phase 7 (Testing, Screenshots & Docs) | Hoàn tất 8 Jest suites (23 tests), chụp 12 ảnh giao diện THPT trong `docs/images/`, cập nhật đồng bộ tài liệu OOAD, ADR-0004 và `README.md`. | Toàn bộ build/test/link/secret gates pass. |
