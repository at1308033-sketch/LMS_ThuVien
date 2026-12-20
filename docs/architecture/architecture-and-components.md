# Kiến trúc Phần mềm, Thành phần Hệ thống & Lộ trình Triển khai (Giai đoạn 3)

> [!NOTE]
> Tài liệu này đặc tả **Kiến trúc Mục tiêu (Target Architecture)** cho hệ thống **School Library Management System** (Quản lý Thư viện Trường Tiểu học & THCS), đồng thời đối chiếu trực tiếp với **Hiện trạng Workspace** trong `backend/` và `frontend/` đã được xác minh tại thời điểm phân tích. Định hướng nghiệp vụ kế thừa từ [requirements-and-use-cases.md](../requirements/requirements-and-use-cases.md) và các quyết định nền tảng trong [OOAD_ARCHITECTURE.md](../OOAD_ARCHITECTURE.md).

---

## 1. Chiến lược Kiến trúc: Modular Monolith + Layered Architecture + Pure OOP

### 1.1. Phân biệt Hiện trạng Workspace và Kiến trúc Mục tiêu

Workspace hiện tại đang vận hành theo mô hình tách 2 ứng dụng độc lập (`backend/` dùng NestJS 11 + Prisma 6 và `frontend/` dùng Next.js 15 App Router), phục vụ ngữ cảnh thư viện đại học/công cộng với 13 module trong `backend/src/modules/` và thư mục `backend/src/core/`. Khi chuyển sang nghiệp vụ **Trường Tiểu học & THCS** với 4 tác nhân (`Administrator`, `Librarian`, `Teacher`, `Student`), mô hình tổ chức học vụ và 3 vòng đời trạng thái tách biệt (`BorrowRequest`, `BorrowTransaction`, `BookCopy`), kiến trúc tổng thể giữ nguyên ưu điểm **Modular Monolith** nhưng tái cấu trúc ranh giới module và độ thuần khiết của tầng Domain Core.

| Tiêu chí | Hiện trạng Workspace (`backend/` + `frontend/`) | Kiến trúc Mục tiêu (School LMS) |
| --- | --- | --- |
| Phong cách triển khai | Modular Monolith (`AppModule` nạp 13 modules) + Next.js App Router | Modular Monolith tái tổ chức theo 10 bounded modules chuẩn hóa cho trường học + Next.js App Router phân vai |
| Tách lớp bên trong module | Controller + Service + một phần Repository (`books`, `readers`), nhiều service gọi thẳng `PrismaService` | Kiến trúc 4 tầng nghiêm ngặt (Presentation, Business Logic/Domain, Data Access, Infrastructure) với Dependency Inversion hoàn chỉnh |
| Độ thuần khiết Domain Core | `core/states/*`, `core/strategies/*`, `IBookRepository` vẫn import `@prisma/client` và `@nestjs/common` | Domain Entities, Policy Strategies, State Machines và Repository Interfaces thuần TypeScript, không phụ thuộc NestJS hay Prisma |
| Cơ chế giao dịch liên miền | `PrismaService.$transaction` gọi trực tiếp trong `LoansService` | Application Service điều phối qua `UnitOfWork` / Transaction Port, đảm bảo ACID giữa `BorrowRequest`, `BorrowTransaction` và `BookCopy` |
| Phân quyền & Cổng người dùng | `ADMIN`, `LIBRARIAN` dùng `AppShell`; `READER` dùng chung `/portal` | 4 vai trò RBAC (`PermissionGuard` + `RolesGuard`); Frontend tách trải nghiệm cho Tiểu học (Khối 1-5), THCS (Khối 6-9), Giáo viên, Thủ thư và Quản trị viên |

### 1.2. Lý do lựa chọn Modular Monolith kết hợp Pure OOP

1. **Tính gắn kết nghiệp vụ cao (High Cohesion, Controlled Coupling)**:
   Mỗi miền nghiệp vụ (`Catalog`, `Inventory`, `Borrowing`, `Academic`, `Policy`, `Auth/RBAC`, `Notifications`, `Reports`, `Audit`) sở hữu các Entity, Use Case Service và Repository riêng. Các module không truy cập trực tiếp bảng dữ liệu của module khác, mà giao tiếp thông qua Service/Facade công khai hoặc sự kiện miền qua `EventEmitter2`.
2. **Đảm bảo Transaction cục bộ (ACID) giữa Inventory và Circulation**:
   Các nghiệp vụ cốt lõi như duyệt yêu cầu mượn (`UC-09`), giao sách (`UC-10`) và trả sách (`UC-11`) bắt buộc cập nhật đồng thời trạng thái `BorrowRequest`, tạo/cập nhật `BorrowTransaction` + `BorrowItem` và khóa/chuyển trạng thái `BookCopy` (`BR-03`, `BR-04`, `BR-07`). Nhờ dùng chung một cơ sở dữ liệu PostgreSQL (NeonDB) trong một tiến trình Modular Monolith, hệ thống thực thi transaction cục bộ tức thời qua Prisma mà không phát sinh độ phức tạp của distributed Saga hay Two-Phase Commit.
3. **Loại bỏ chi phí vận hành phân tán của Microservices**:
   Hệ thống trường Tiểu học & THCS có quy mô dữ liệu và lưu lượng tập trung tại một đơn vị trường học. Microservices sẽ tạo độ trễ mạng giữa các service (đặc biệt bất lợi trên Vercel Serverless), đòi hỏi service discovery, message broker riêng và nhân đôi công sức kiểm thử tích hợp.
4. **Dễ kiểm thử tự động và minh bạch khi bảo vệ đồ án OOAD**:
   Với Pure OOP ở tầng Domain Core, toàn bộ quy tắc nghiệp vụ (`BR-01` đến `BR-10`), máy trạng thái và chiến lược chính sách có thể kiểm thử bằng Jest unit test thuần túy (tốc độ mili-giây, không cần khởi tạo database thật hoặc NestJS DI container).

---

## 2. Kiến trúc 4 Tầng & Hướng Phụ thuộc (Dependency Direction)

### 2.1. Sơ đồ Hướng Phụ thuộc Bắt buộc

Trong kiến trúc mục tiêu, mọi module Backend đều tuân thủ nguyên tắc **Dependency Inversion Principle (DIP)**: tầng ngoài cùng (Presentation và Data Access) phụ thuộc vào tầng Business Logic / Domain Core; tầng Domain không bao giờ phụ thuộc ngược ra tầng ngoài.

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

### 2.2. Quy tắc Độc lập của Tầng Domain và Tầng Ứng dụng

1. **Tầng Presentation (`*.controller.ts`, `dto/*.ts`, `guards/*.ts`)**:
   - Chỉ nhận HTTP Request, xác thực DTO qua `ValidationPipe`, kiểm tra JWT và quyền qua `JwtAuthGuard` + `PermissionGuard`/`RolesGuard`, sau đó gọi Application Service và trả Response DTO.
   - Tuyệt đối không chứa câu lệnh `if/else` kiểm tra hạn mức mượn hay chuyển trạng thái sách.
2. **Tầng Business Logic / Domain Core (`domain/`, `core/`)**:
   - `Domain Entities`, `State Machines`, `Policy Strategies`, `Domain Exceptions` và `Repository Interfaces` được viết **thuần TypeScript 100%**.
   - **Cấm import** `@nestjs/*`, Express `Request`/`Response`, hoặc `@prisma/client` bên trong Domain Entities, Domain Rules và Repository Interfaces.
   - Mọi vi phạm quy tắc nghiệp vụ ném ra `DomainException` thuần (ví dụ `InvalidStateTransitionError`, `BorrowLimitExceededError`, `CopyNotAvailableError`), sau đó tầng Presentation/Cross-Cutting dùng `DomainExceptionFilter` để ánh xạ sang mã HTTP (`400`, `403`, `404`, `409`) một cách thống nhất.
3. **Tầng Data Access (`repositories/`, `mappers/`)**:
   - Cài đặt (`implements`) các interface thuộc tầng Business Logic bằng `PrismaService`.
   - Chứa các lớp Mapper (`BookPrismaMapper`, `BookCopyPrismaMapper`, `BorrowTransactionPrismaMapper`, `StudentPrismaMapper`) để chuyển đổi bản ghi Prisma thành Domain Entity thuần và ngược lại.
4. **Tầng Infrastructure (`prisma/`, `auth/`, `events/`, `notifications/`)**:
   - Cung cấp kết nối PostgreSQL qua `PrismaService`, ký/giải mã JWT (`Passport` + `@nestjs/jwt`), băm mật khẩu (`bcryptjs`), bus sự kiện `@nestjs/event-emitter` và gửi email SMTP (`nodemailer`).

### 2.3. Điểm yếu Hiện trạng Workspace & Kế hoạch Refactor

Kiểm tra mã nguồn hiện tại trong `backend/src/` cho thấy 4 điểm rò rỉ phụ thuộc cần xử lý khi chuyển sang Kiến trúc Mục tiêu:

| Vị trí Hiện trạng Workspace | Vấn đề Kiến trúc Cần Khắc phục | Phương án Refactor sang Kiến trúc Mục tiêu |
| --- | --- | --- |
| `backend/src/modules/books/repositories/book.repository.interface.ts` và `readers/repositories/reader.repository.interface.ts` | `IBookRepository` và `IReaderRepository` import trực tiếp `Book`, `Reader`, `Prisma.BookUncheckedCreateInput` từ `@prisma/client`. | Thay thế bằng kiểu `BookEntity`, `BookCopyEntity`, `StudentEntity`, `TeacherEntity` và kiểu input thuần TS (`CreateBookInput`, `BookSearchCriteria`) định nghĩa tại tầng Domain/Application. |
| `backend/src/core/states/book.state.ts` và `loan.state.ts` | Import `BookStatus`, `LoanStatus` từ `@prisma/client` và ném `BadRequestException` của `@nestjs/common`. | Định nghĩa enum miền thuần TS (`CopyStatus`, `BorrowRequestStatus`, `BorrowTransactionStatus`) trong `core/domain/enums/` và ném `DomainRuleException` thuần; ánh xạ enum Prisma ở tầng Data Access. |
| `backend/src/core/strategies/fine-calculation.strategy.ts` và `borrowing-policy.strategy.ts` | Gắn `@Injectable()` của NestJS, import `ReaderType` từ `@prisma/client` và hardcode mức phạt/số ngày mượn trong mã nguồn. | Chuyển thành Domain Strategy nhận `LibraryPolicyConfig` đọc từ DB (`PolicyModule`) theo nhóm đối tượng (`PRIMARY_STUDENT`, `SECONDARY_STUDENT`, `TEACHER`), không hardcode hằng số nghiệp vụ (`BR-08`). |
| `backend/src/modules/loans/loans.service.ts` và `auth/guards/roles.guard.ts` | `LoansService` inject trực tiếp `PrismaService` để truy vấn nhiều bảng; `RolesGuard` chỉ kiểm tra `UserRole` (`ADMIN`, `LIBRARIAN`) từ `@prisma/client`. | Đưa truy vấn vào các Prisma Repository chuyên biệt; dùng `UnitOfWork` port để gom `BorrowRequest` + `BorrowTransaction` + `BookCopy` vào cùng transaction; nâng cấp `PermissionGuard` kiểm tra `Permission.code` cho đủ 4 tác nhân. |

---

## 3. Biểu đồ Thành phần (Component Diagram)

### 3.1. Kiến trúc Thành phần Toàn hệ thống

```mermaid
flowchart TB
    subgraph FE["Next.js 15 Frontend Web App (frontend/, Vercel sin1)"]
        subgraph FE_LAYOUT["Layout & Role Navigation"]
            L_ADMIN["AdminLayout<br/>(Quan tri he thong)"]
            L_LIB["LibrarianLayout<br/>(Quay tac nghiep Thu thu)"]
            L_TEACH["TeacherPortal<br/>(Cong Giao vien)"]
            L_STUD["StudentPortal<br/>(Giao dien Tieu hoc 1-5 & THCS 6-9)"]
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

### 3.2. Ánh xạ từ 13 Module Hiện trạng sang 10 Module Kiến trúc Mục tiêu

| Module Kiến trúc Mục tiêu | Nguồn từ Hiện trạng (`backend/src/modules/`) | Trách nhiệm Chính trong School LMS |
| --- | --- | --- |
| `AuthModule` | `auth` | Đăng nhập JWT stateless, kiểm tra `User.status === ACTIVE` (`BR-01`), đổi mật khẩu, xem hồ sơ cá nhân (`UC-01`). |
| `UsersRbacModule` | `users` + một phần `auth` | Quản lý `User`, `Role`, `Permission`, `UserRole`, `RolePermission`, cấp/khóa tài khoản (`UC-02`). |
| `AcademicModule` | `readers` (tái thiết kế hoàn toàn) | Quản lý `AcademicYear`, `GradeLevel` (Khối 1-5 Tiểu học, Khối 6-9 THCS), `SchoolClass`, hồ sơ `Student` và `Teacher` (`UC-03`, `BR-02`). |
| `CatalogModule` | `books` (phần thông tin đầu sách) + `suppliers` | Quản lý đầu sách (`Book`), `Author`, `BookAuthor`, `Publisher`, `Category` và nhà cung cấp (`UC-05`), tách hoàn toàn khỏi bản sao vật lý. |
| `InventoryModule` | `books` (phần trạng thái cuốn sách, tách mới) | Quản lý từng `BookCopy` (`copyCode`, kệ sách, tình trạng vật lý `GOOD`/`WORN`/`DAMAGED`/`LOST` và 5 trạng thái `Available`, `Reserved`, `Borrowed`, `Damaged`, `Lost`) (`UC-06`). |
| `BorrowingModule` | `loans` + `reservations` + `fines` + `portal` (nghiệp vụ) | Điều phối trọn vẹn 3 vòng đời: `BorrowRequest` (`UC-08`, `UC-09`), `BorrowTransaction` + `BorrowItem` (`UC-10`, `UC-11`), gia hạn (`UC-12`), quá hạn & xử lý hỏng/mất (`UC-11b`, `UC-13`). |
| `PolicyModule` | Hardcode trong `core/strategies/` (tách mới) | Lưu trữ và cung cấp `LibraryPolicy` động theo nhóm đối tượng (`PRIMARY_STUDENT`, `SECONDARY_STUDENT`, `TEACHER`) (`UC-04`, `BR-08`). |
| `NotificationsModule` | `notifications` | Lưu trữ thông báo In-App và điều phối `NotificationChannelStrategy` (In-App + SMTP Email) khi có sự kiện mượn/trả/quá hạn (`UC-15`). |
| `ReportsModule` | `reports` | Tổng hợp thống kê tổng quan đầu sách, bản sao khả dụng, lượt mượn theo lớp/thời gian, danh sách quá hạn (`UC-14`). |
| `AuditModule` | `audit-logs` + `system` | Ghi nhận bất biến `AuditLog` qua Listener/Interceptor (`BR-10`), tra cứu nhật ký và sao lưu/xuất dữ liệu hệ thống (chỉ Administrator). |

*Ghi chú về `PortalModule`*: Ở hiện trạng workspace, `backend/src/modules/portal/` đóng vai trò controller riêng cho độc giả đăng nhập bằng Email + Số thẻ. Ở kiến trúc mục tiêu, vì `Teacher` và `Student` đều đăng nhập qua `AuthModule` chuẩn với JWT mang `role` và `permissions`, các endpoint tự phục vụ được kiểm soát trực tiếp bằng `@Permissions(...)` và điều kiện sở hữu `currentUser.id` tại `CatalogModule`, `BorrowingModule` và `NotificationsModule` (hoặc giữ một facade `/api/portal/*` mỏng chỉ định tuyến tới các service trên nếu cần tương thích UI).

---

## 4. Kiến trúc Frontend theo 4 Vai trò & Trải nghiệm Lứa tuổi

### 4.1. Phân tách Layout và Route Group

Hiện trạng workspace dùng `AppShell.tsx` cho `ADMIN`/`LIBRARIAN` và một trang `/portal` đơn lẻ cho `READER`. Kiến trúc mục tiêu trên `frontend/src/app/` chia trải nghiệm thành 4 không gian giao diện rõ rệt dựa trên `user.role` và `student.gradeCategory` (`PRIMARY` hoặc `SECONDARY`):

| Vai trò / Nhóm người dùng | Layout & Nhóm Route Mục tiêu | Đặc thù Giao diện & Trải nghiệm Người dùng (UX) | Chức năng Chính được phép truy cập |
| --- | --- | --- | --- |
| **Học sinh Tiểu học** (Khối 1-5, `PRIMARY`) | `StudentPortal` (Chế độ Tiểu học, `/portal/student`) | Thiết kế trực quan cao: thẻ sách kích thước lớn ưu tiên ảnh bìa, cỡ chữ rõ ràng, hạn chế form nhiều trường, bộ lọc theo chủ đề/màu sắc, nhãn trạng thái màu sắc đơn giản (`Còn sách` xanh lá, `Đang giữ chỗ` vàng, `Sắp hết hạn`/`Quá hạn` đỏ), quy trình gửi `BorrowRequest` tối đa 2 thao tác. | Tra cứu sách dễ hiểu (`UC-07`), xem số bản `Available`, gửi/hủy yêu cầu mượn (`UC-08`), xem sách đang mượn & hạn trả (`UC-12`), đọc thông báo (`UC-15`). |
| **Học sinh THCS** (Khối 6-9, `SECONDARY`) | `StudentPortal` (Chế độ THCS, `/portal/student`) | Mật độ thông tin cân bằng: thanh tìm kiếm đa tiêu chí (tên sách, tác giả, thể loại, độ tuổi/khối lớp), bảng hoặc lưới đầu sách kèm số bản `Available`, theo dõi chi tiết số lượt gia hạn còn lại theo `LibraryPolicy`. | Toàn bộ quyền cổng học sinh (`UC-07`, `UC-08`, `UC-12`, `UC-15`) với bộ lọc và lịch sử mượn trả đầy đủ. |
| **Giáo viên** (`TEACHER`) | `TeacherPortal` (`/portal/teacher`) | Giao diện tối ưu cho tra cứu học liệu giảng dạy: hỗ trợ chọn nhiều đầu sách/bản sao trong một `BorrowRequest` theo nhu cầu lớp học, hiển thị rõ hạn mức riêng của Giáo viên và tổ bộ môn. | Tra cứu nâng cao (`UC-07`), gửi/hủy yêu cầu mượn (`UC-08`), yêu cầu gia hạn (`UC-12`), theo dõi thông báo (`UC-15`). |
| **Thủ thư** (`LIBRARIAN`) | `LibrarianLayout` (kế thừa và tinh gọn từ `AppShell.tsx`, `/catalog`, `/inventory`, `/circulation`, `/reports`) | Tối ưu tốc độ thao tác quầy thư viện: ô nhập/tìm nhanh theo `copyCode`, danh sách `BorrowRequest` chờ duyệt ưu tiên hàng đầu, bảng giao/nhận từng `BorrowItem`, hộp thoại ghi nhận sách hỏng/mất và quá hạn (`BR-07`). | Quản lý `Book` & `BookCopy` (`UC-05`, `UC-06`), duyệt yêu cầu (`UC-09`), giao/trả/gia hạn/quá hạn (`UC-10`, `UC-11`, `UC-11b`, `UC-12`, `UC-13`), xem báo cáo (`UC-14`). |
| **Quản trị viên** (`ADMIN`) | `AdminLayout` (`/users`, `/academic`, `/policies`, `/reports`, `/audit-log`, `/system`) | Bảng quản trị tổng thể: quản lý cây Năm học -> Khối -> Lớp -> Học sinh/Giáo viên, cấu hình tham số `LibraryPolicy` theo từng cấp, phân quyền `Role`/`Permission`, tra cứu `AuditLog`. | Quản lý User/RBAC (`UC-02`), Học vụ (`UC-03`), Chính sách (`UC-04`), Báo cáo (`UC-14`), Audit Log & Sao lưu. |

### 4.2. Ranh giới Bảo mật giữa Frontend và Backend

- **Frontend chỉ chịu trách nhiệm hiển thị và UX**: `AuthContext` (`frontend/src/context/AuthContext.tsx`) đọc thông tin vai trò và `gradeCategory` từ phiên đăng nhập để điều hướng route và ẩn các nút không phù hợp với vai trò hoặc lứa tuổi. Giao diện Tiểu học hay THCS là quyết định trình bày, không phải cơ chế bảo mật.
- **Mọi dữ liệu đi qua `ApiClient` tập trung**: Toàn bộ lời gọi API sử dụng instance Axios duy nhất tại `frontend/src/services/api.ts`, tự động đính kèm header `Authorization: Bearer <token>` và xử lý chuyển về `/login` khi nhận HTTP `401`.
- **Backend nắm toàn quyền thực thi nghiệp vụ và RBAC (`BR-09`)**: Nếu một người dùng dùng công cụ ngoài trình duyệt gọi trực tiếp API của Thủ thư hoặc Quản trị viên bằng token Học sinh/Giáo viên, `PermissionGuard` và `RolesGuard` tại Backend sẽ chặn ngay với HTTP `403 Forbidden`. Mọi kiểm tra sở hữu bản ghi (`BorrowRequest.requesterId`, `BorrowTransaction.borrowerId`) và hạn mức `LibraryPolicy` đều được kiểm chứng độc lập trên Backend.

---

## 5. Biểu đồ Triển khai (Deployment Diagram)

Hệ thống giữ nguyên kiến trúc triển khai Dual Vercel Serverless tại vùng Singapore (`sin1`) kết nối tới NeonDB Managed PostgreSQL (`ap-southeast-1` Singapore) nhằm tối thiểu hóa độ trễ mạng giữa tầng API và cơ sở dữ liệu (chi tiết cấu hình thực tế tại `backend/vercel.json`, `frontend/vercel.json`, `backend/api/index.js`, `backend/src/app.setup.ts`).

```mermaid
flowchart LR
    subgraph CLIENT["Client Tier (Truong Tieu hoc & THCS)"]
        B_STUD["Browser / Tablet<br/>(Hoc sinh Tieu hoc & THCS)"]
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

### Đặc điểm Kỹ thuật của Môi trường Triển khai Hiện có cần Bảo toàn

1. **Khởi động Serverless nhanh và tái sử dụng instance**: `backend/src/app.setup.ts` lưu cache đối tượng Express đã khởi tạo (`cachedServer`) giữa các lần warm invocation; `PrismaService` áp dụng lazy connection trong `onModuleInit()` để không chặn các endpoint không cần DB như `/api/health`.
2. **Xác thực Stateless phù hợp Serverless**: JWT chứa danh tính, vai trò và quyền cơ bản được ký sẵn; không lưu session trên RAM container vì các hàm serverless của Vercel không chia sẻ bộ nhớ (theo quyết định thiết kế trong [0002-stateless-jwt-rbac-vercel-sin1.md](../adr/0002-stateless-jwt-rbac-vercel-sin1.md)). Các kiểm tra trạng thái tài khoản (`ACTIVE`/`LOCKED`) cho giao dịch mượn trả vẫn truy vấn DB để bảo đảm hiệu lực tức thời (`BR-01`).
3. **Đóng gói đúng Prisma Binary cho Linux Serverless**: `backend/prisma/schema.prisma` khai báo `binaryTargets = ["native", "rhel-openssl-3.0.x"]` và `backend/vercel.json` chỉ định `includeFiles: "{dist/**,node_modules/.prisma/**}"` kèm `buildCommand: "npx prisma generate && npm run build:nest"`.
4. **Phân tách `DATABASE_URL` và `DIRECT_URL`**: Runtime serverless dùng chuỗi kết nối qua Pooler (`DATABASE_URL`) để tránh cạn kết nối PostgreSQL, còn lệnh migration dùng `DIRECT_URL` kết nối trực tiếp tới NeonDB.

---

## 6. Đối chiếu Cấu trúc Thư mục & Lộ trình Triển khai (Phase 5-7 Roadmap)

### 6.1. So sánh Cấu trúc Thư mục: `backend/` + `frontend/` vs `apps/api` + `apps/web`

Tài liệu định hướng thiết kế (Section 12) minh họa cách đặt tên thư mục theo chuẩn monorepo `apps/api` và `apps/web`, trong khi workspace hiện tại và quy tắc dự án (`.agents/rules/folder-structure.md`) đang vận hành trên `backend/` và `frontend/`. Bảng dưới đây phân tích sự đánh đổi giữa hai phương án:

| Tiêu chí đánh giá | Phương án A: Tiến hóa trong `backend/` + `frontend/` (Khuyến nghị) | Phương án B: Tái cấu trúc sang `apps/api` + `apps/web` (Minh họa Section 12) |
| --- | --- | --- |
| Tính liên tục Vercel Deploy (`sin1`) | Giữ nguyên Root Directory trên 2 Vercel project, `backend/vercel.json` và `frontend/vercel.json` hoạt động ngay không cần cấu hình lại CI/CD. | Phải cập nhật Root Directory trên Vercel dashboard, sửa toàn bộ đường dẫn build, includeFiles và script kiểm tra. |
| Tuân thủ quy tắc workspace hiện tại | Phù hợp hoàn toàn với `.agents/rules/folder-structure.md`, `AGENTS.md`, `README.md` và bộ kỹ năng `.agents/skills/`. | Cần sửa lại toàn bộ rules, skills, script và tài liệu tham chiếu đường dẫn cũ. |
| Khả năng tách lớp kiến trúc 4 tầng | Đáp ứng 100%: chỉ cần bổ sung cấu trúc `domain/`, `application/`, `infrastructure/`, `presentation/` (hoặc `core/domain/` + `modules/<feature>/`) ngay bên trong `backend/src/`. | Đáp ứng 100% tương tự Phương án A, chỉ khác tên thư mục gốc chứa ứng dụng. |
| Chia sẻ Type Contract Frontend/Backend | Hiện tại tách biệt qua `frontend/src/types/` và DTO backend, tránh coupling build giữa Next.js và NestJS. | Thuận lợi hơn nếu tương lai dùng Turborepo/pnpm workspace để chia sẻ `packages/shared-types`. |
| Rủi ro khi triển khai đồ án | Thấp: tập trung toàn bộ thời gian vào Domain Modeling, Business Rules, UI 4 vai trò và kiểm thử. | Cao hơn: phát sinh chi phí di chuyển file, sửa import/path và nguy cơ gãy pipeline deploy hiện có. |

**Khuyến nghị kiến trúc**: Giữ nguyên hai thư mục cấp gốc **`backend/`** và **`frontend/`** để bảo toàn hạ tầng triển khai Vercel `sin1` đang hoạt động và quy chuẩn `.agents/rules/folder-structure.md`. Đồng thời áp dụng triệt để cấu trúc Modular Monolith 4 tầng và Pure OOP ngay bên trong `backend/src/`. Chỉ chuyển sang `apps/api` + `apps/web` nếu dự án mở rộng thành hệ sinh thái đa ứng dụng có package dùng chung ở giai đoạn sau.

### 6.2. Cấu trúc Thư mục Đề xuất bên trong `backend/` và `frontend/`

```text
LMS_ThuVien/
├── backend/
│   ├── api/index.js                        # Vercel serverless entry (giu nguyen)
│   ├── prisma/schema.prisma                # Mo rong Schema School LMS (Phase 5A)
│   └── src/
│       ├── core/
│       │   ├── domain/                     # Pure TS: DomainException, enums mien, base contracts
│       │   ├── factories/                  # DomainIdFactory (BK, BC, BR, BT, ST, TC, AL, NT)
│       │   ├── states/                     # BorrowRequestState, BorrowTransactionState, BookCopyState
│       │   ├── strategies/                 # BorrowingPolicy, ViolationPolicy, NotificationChannel
│       │   ├── events/                     # Domain event contracts & EventEmitter listeners
│       │   ├── filters/                    # DomainExceptionFilter & PrismaExceptionFilter
│       │   └── interfaces/                 # IRepository, IUnitOfWork ports (khong import Prisma)
│       └── modules/
│           ├── auth/                       # JWT, Login, Profile, Password
│           ├── users-rbac/                 # User, Role, Permission, PermissionGuard
│           ├── academic/                   # AcademicYear, GradeLevel, SchoolClass, Student, Teacher
│           ├── catalog/                    # Book, Author, Publisher, Category, Supplier
│           ├── inventory/                  # BookCopy, copyCode, physicalCondition, status
│           ├── borrowing/                  # BorrowRequest, BorrowTransaction, BorrowItem, Renewal, Overdue
│           ├── policy/                     # LibraryPolicy dynamic config per target group
│           ├── notifications/              # InApp + Email notification dispatching
│           ├── reports/                    # Dashboard KPIs, Top Books, Overdue Reports
│           └── audit/                      # AuditLog query, export, backup ops
└── frontend/
    └── src/
        ├── app/
        │   ├── (auth)/login/               # Dang nhap thong nhat cho 4 vai tro
        │   ├── portal/student/             # Giao dien Hoc sinh (tu dong adaptive Tieu hoc vs THCS)
        │   ├── portal/teacher/             # Giao dien Giao vien
        │   ├── librarian/                  # Quay Thu thu: Catalog, Inventory, Requests, Checkout/Return
        │   └── admin/                      # Quan tri: Academic, Policies, Users/RBAC, Reports, Audit
        ├── components/                     # Shared UI + Role Layouts (StudentPrimaryView, StudentSecondaryView, ...)
        ├── context/AuthContext.tsx         # Luu session, role, permissions, gradeCategory
        ├── services/api.ts                 # Centralized Axios client
        └── types/                          # TypeScript domain contracts dong bo voi API
```

### 6.3. Lộ trình Triển khai Kiểm thử được (Phase 5-7 Roadmap)

Mỗi giai đoạn được thiết kế thành một lát cắt dọc (vertical slice) có thể biên dịch và kiểm thử độc lập trước khi chuyển sang bước kế tiếp:

| Giai đoạn / Slice | Phạm vi Công việc Trọng tâm | Cổng Kiểm chứng (Verification Gate) |
| --- | --- | --- |
| **Phase 5A: Schema & Pure Domain Core** | Mở rộng `backend/prisma/schema.prisma` cho mô hình Trường Tiểu học & THCS (`AcademicYear`, `GradeLevel`, `SchoolClass`, `Student`, `Teacher`, `Role`, `Permission`, `Author`, `Publisher`, `Category`, `Book`, `BookCopy`, `BorrowRequest`, `BorrowTransaction`, `BorrowItem`, `LibraryPolicy`). Tái cấu trúc `core/` thuần TypeScript (Entities, State Machines 3 vòng đời, Strategies, `DomainException`, `IUnitOfWork`). | `npx prisma validate`, `npm run build:nest`, bộ Jest unit test thuần cho State Machines & Strategies đạt 100% pass. |
| **Phase 5B: Identity, RBAC, Academic & Policy** | Xây dựng `AuthModule`, `UsersRbacModule` (`JwtAuthGuard` + `PermissionGuard`), `AcademicModule` và `PolicyModule` (`LibraryPolicy` động cho `PRIMARY_STUDENT`, `SECONDARY_STUDENT`, `TEACHER`). | Unit & integration tests kiểm chứng `BR-01`, `BR-02`, `BR-08`, `BR-09` (chặn tài khoản `LOCKED`, chặn HS/GV gọi API quản trị). |
| **Phase 5C: Catalog & BookCopy Inventory** | Tách `CatalogModule` (đầu sách + tác giả N-N + NXB + thể loại) và `InventoryModule` (từng `BookCopy` + `copyCode` + tình trạng vật lý + 5 trạng thái). Refactor toàn bộ Repository & Prisma Mapper để tách `@prisma/client` khỏi interface. | Kiểm chứng đếm số bản sao `Available` độc lập với số đầu sách (`FR-03.2`), lọc theo độ tuổi/khối lớp và chuyển trạng thái `BookCopy`. |
| **Phase 5D: Borrowing, Notification, Reports & Audit** | Triển khai `BorrowingModule` sử dụng `UnitOfWork` / `Prisma.$transaction` cho luồng `BorrowRequest` -> `BorrowTransaction` -> `BookCopy`; cài đặt trả lẻ/toàn phần, gia hạn theo `LibraryPolicy`, đánh dấu quá hạn, ghi nhận hỏng/mất (`BR-03` đến `BR-07`, `BR-10`); nối `EventEmitter2` với `NotificationsModule` và `AuditModule`; hoàn thiện `ReportsModule`. | Integration tests cho race condition / giao sách trùng, rollback transaction khi lỗi, chặn trả trùng (`BR-05`), chặn gia hạn quá lượt (`BR-06`), phát sinh `Notification` và `AuditLog`. |
| **Phase 6: Role-based Frontend & Age-differentiated UX** | Cập nhật `frontend/src/types/`, `frontend/src/services/api.ts`, `AuthContext.tsx` và xây dựng các nhóm giao diện cho Quản trị viên, Thủ thư, Giáo viên, Học sinh Tiểu học (Khối 1-5) và Học sinh THCS (Khối 6-9). | `cd frontend; npm run build` thành công không lỗi TypeScript/Route; kiểm tra hiển thị responsive (desktop & tablet) và phân luồng giao diện theo vai trò/lứa tuổi. |
| **Phase 7: Testing, Security Scan & Consistency Audit** | Hoàn thiện bộ Jest unit/integration tests, Supertest API end-to-end cho luồng mượn trả đầy đủ, kiểm tra rò rỉ bí mật (`trufflehog`), rà soát truy vấn DB/index NeonDB và cập nhật đồng bộ `docs/OOAD_ARCHITECTURE.md`, `docs/adr/`, `README.md`. | Toàn bộ `npm test` và `npm run build` ở cả 2 gói xanh; báo cáo kiểm thử tại `docs/qa/` xác nhận đầy đủ các quy tắc `BR-01` đến `BR-10`. |
