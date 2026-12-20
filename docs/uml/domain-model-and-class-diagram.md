# Mô hình miền nghiệp vụ và thiết kế lớp (OOA / OOD): Hệ thống quản lý thư viện trường THPT

> [!NOTE]
> Tài liệu thuộc Giai đoạn 2 và 3 (Object-Oriented Analysis & Design) của High School Library Management System (Trường THPT Khối 10-12), đồng bộ với [Tài liệu Yêu cầu & Use Case](../requirements/requirements-and-use-cases.md) và mã nguồn tại `backend/src/core/domain/`.

## 1. Đối chiếu kiến trúc ban đầu và mô hình miền THPT

Từ thiết kế ban đầu cho thư viện đại học/công cộng, mô hình miền được chuẩn hóa cho Trường THPT (Khối 10, 11, 12):

| Khía cạnh | Nền tảng ban đầu | Thiết kế hiện hành (Trường THPT) |
| --- | --- | --- |
| Lược đồ dữ liệu | 10 bảng Prisma (`User`, `Supplier`, `Book` gộp bản sao vật lý, `Reader`, `Loan`, `Fine`), chưa có năm học và lớp. | 22 bảng, 10 enum chuẩn 3NF: tách danh mục (`Book`, `Author`, `Publisher`, `Category`) khỏi từng bản sao (`BookCopy`), bổ sung tổ chức học vụ THPT (`AcademicYear`, `SchoolClass` Khối 10-12, `Student`, `Teacher`). |
| Tính đóng gói của Entity | Quy tắc nằm ở service hoặc lớp `State` tách rời. | Domain Entities (`BookCopyEntity`, `BorrowRequestEntity`, `BorrowTransactionEntity`, `SchoolClassEntity`) đóng gói trực tiếp chuyển trạng thái và bất biến (`BR-01`..`BR-10`). |
| Độc lập tầng miền (DIP) | `IBookRepository` import kiểu `@prisma/client`; nhiều service gọi trực tiếp `PrismaService`. | Domain Entities, Value Objects, Enums và Repository Ports viết bằng TypeScript thuần, không import `@nestjs/*` hay `@prisma/client`. |
| Chính sách mượn trả | Hardcode theo `STUDENT`, `LECTURER`, `PUBLIC`. | `LibraryPolicy` lưu cấu hình động trong CSDL theo 2 nhóm THPT (`STUDENT`, `TEACHER`), đánh giá qua `IBorrowPolicyStrategy`. |

## 2. Phân tích đối tượng nghiệp vụ (Object-Oriented Analysis)

### 2.1. Bảng phân loại khái niệm miền nghiệp vụ

| Nhóm miền | Tên khái niệm | Phân loại OOA | Vai trò và trách nhiệm chính |
| --- | --- | --- | --- |
| Identity & RBAC | `User` | Entity | Lưu thông tin định danh đăng nhập (`email`, `passwordHash`), trạng thái tài khoản (`AccountStatus`) và tập `Role` được gán. |
| Identity & RBAC | `Role` | Entity | Đại diện cho 4 vai trò hệ thống (`Administrator`, `Librarian`, `Teacher`, `Student`), gom nhóm các quyền truy cập. |
| Identity & RBAC | `Permission` | Entity | Đơn vị quyền chi tiết (`catalog:read`, `borrow-request:create`, `circulation:checkout`, ...) dùng để kiểm tra phân quyền. |
| Identity & RBAC | `AccountStatus` | Enum | Trạng thái hoạt động của tài khoản: `ACTIVE`, `LOCKED`, `INACTIVE` (`FR-01.1`, `BR-01`). |
| Identity & RBAC | `UserRole` | Mối quan hệ N-N | Liên kết N-N giữa `User` và `Role` (một tài khoản có thể đảm nhiệm nhiều vai trò khi cần). |
| Identity & RBAC | `RolePermission` | Mối quan hệ N-N | Liên kết N-N giữa `Role` và `Permission` theo mô hình RBAC chuẩn. |
| Academic | `AcademicYear` | Entity | Quản lý niên khóa học tập (ví dụ `2025-2026`), mốc bắt đầu/kết thúc và cờ niên khóa hiện hành. |
| Academic | `SchoolClass` | Entity | Lớp học THPT thuộc một `AcademicYear`, mang thông tin khối lớp (`gradeLevel` 10..12) và kiểm tra ràng buộc `assertValidHighSchoolGrade`. |
| Academic | `Student` | Entity | Hồ sơ học sinh THPT gắn với một `SchoolClass`, `User` và `LibraryCardNumber`; thực thi `IBorrowerProfile`. |
| Academic | `Teacher` | Entity | Hồ sơ giáo viên gắn với `User`, tổ bộ môn và `LibraryCardNumber`; thực thi `IBorrowerProfile`. |
| Academic | `LibraryCardNumber` | Value Object | Số thẻ thư viện chuẩn hóa (ví dụ `LIB-2026-001`), bất biến và so sánh theo giá trị. |
| Academic | `IBorrowerProfile` | Domain Interface | Giao diện chung cho người mượn (`Student`, `Teacher`) gồm `getPolicyGroup()`, `canBorrow()`, `getCardNumber()`. |
| Catalog & Inventory | `Book` | Entity | Đầu sách thư mục (`title`, `isbn`, `publishYear`, `recommendedGradeMin`, `recommendedGradeMax`, liên kết `Category` và `Publisher`), không đại diện cho một cuốn vật lý đơn lẻ. |
| Catalog & Inventory | `Author` | Entity | Tác giả của một hoặc nhiều đầu sách. |
| Catalog & Inventory | `Publisher` | Entity | Nhà xuất bản phát hành đầu sách. |
| Catalog & Inventory | `Category` | Entity | Thể loại / môn học phân loại đầu sách. |
| Catalog & Inventory | `BookAuthor` | Mối quan hệ N-N | Liên kết N-N giữa `Book` và `Author` (một đầu sách có thể có nhiều đồng tác giả). |
| Catalog & Inventory | `BookCopy` | Entity | Bản sao vật lý cụ thể gắn với một `Book`, sở hữu mã vạch `CopyBarcode`, vị trí kệ, tình trạng vật lý và vòng đời trạng thái riêng. |
| Catalog & Inventory | `CopyBarcode` | Value Object | Mã định danh duy nhất trên từng bản sao (`copyCode`), bất biến và kiểm tra định dạng hợp lệ khi khởi tạo. |
| Catalog & Inventory | `BookCopyStatus` | Enum | Vòng đời lưu thông bản sao: `Available`, `Reserved`, `Borrowed`, `Damaged`, `Lost`. |
| Catalog & Inventory | `PhysicalCondition` | Enum | Tình trạng vật lý thực tế của bản sao: `GOOD`, `WORN`, `DAMAGED`, `LOST`. |
| Circulation & Policy | `BorrowRequest` | Entity | Yêu cầu mượn sách do `Student` hoặc `Teacher` tạo; kiểm soát duyệt, từ chối kèm lý do, hoặc tự hủy khi còn `Pending`. |
| Circulation & Policy | `BorrowRequestItem` | Entity | Chi tiết từng đầu sách (`bookId`) và số lượng yêu cầu nằm trong một `BorrowRequest`. |
| Circulation & Policy | `BorrowTransaction` | Entity | Phiếu giao dịch mượn sách thực tế tại quầy, sở hữu ngày mượn, hạn trả (`dueDate`), số lần gia hạn (`renewCount`) và tập `BorrowItem`. |
| Circulation & Policy | `BorrowItem` | Entity | Chi tiết từng `BookCopy` cụ thể trong một `BorrowTransaction`, theo dõi ngày trả lẻ (`returnedAt`) và tình trạng khi trả (`BorrowItemStatus`). |
| Circulation & Policy | `LibraryPolicy` | Entity | Bảng chính sách động lưu hạn mức mượn tối đa, số ngày mượn, số lần gia hạn tối đa, số ngày gia hạn mỗi lần và số ngày giữ chỗ theo `BorrowerPolicyGroup`. |
| Circulation & Policy | `BorrowRequestStatus` | Enum | Vòng đời yêu cầu mượn: `Pending`, `Approved`, `Rejected`, `Cancelled`. |
| Circulation & Policy | `BorrowTransactionStatus` | Enum | Vòng đời giao dịch mượn: `Borrowed`, `Returned`, `Overdue`, `Lost`. |
| Circulation & Policy | `BorrowItemStatus` | Enum | Trạng thái từng bản sao trong phiếu mượn: `Borrowed`, `Returned`, `Damaged`, `Lost`. |
| Circulation & Policy | `BorrowerPolicyGroup` | Enum | Nhóm áp dụng chính sách theo `BR-08`: `STUDENT`, `TEACHER`. |
| Circulation & Policy | `Notification` | Entity | Thông báo gửi tới người dùng (`userId`, tiêu đề, nội dung, loại, trạng thái đã đọc). |
| Circulation & Policy | `NotificationType` | Enum | Mức độ thông báo: `INFO`, `SUCCESS`, `WARNING`, `ERROR`. |
| Circulation & Policy | `AuditLog` | Entity | Bản ghi nhật ký thao tác hệ thống bất biến phục vụ tra soát theo `BR-10`. |
| Core Services & Patterns | `DomainIdFactory` | Factory | Tạo mã định danh nghiệp vụ theo tiền tố (`BK`, `CP`, `BR`, `BT`, `NT`, `AL`) và số thẻ `LibraryCardNumber`. |
| Core Services & Patterns | `IBorrowPolicyStrategy` | Strategy Interface | Hợp đồng đánh giá hạn mức mượn, ngày hẹn trả mặc định và điều kiện gia hạn dựa trên `LibraryPolicy`. |
| Core Services & Patterns | `BorrowingService` | Application Service | Điều phối các use case mượn, duyệt yêu cầu, giao sách, trả sách và gia hạn trên giao dịch CSDL. |

### 2.2. Thiết kế `Student`, `Teacher` và `User`: Composition thay cho Inheritance

`Student` và `Teacher` liên kết với `User` qua Composition/Association (`User "1" --> "0..1" Student`, `User "1" --> "0..1" Teacher`) và không tạo lớp cha chung như `BasePerson` hay `BasePersonService`:

1. Tách xác thực khỏi hồ sơ học vụ: `User` quản lý đăng nhập, mật khẩu, khóa tài khoản và RBAC (`Administrator` và `Librarian` cũng là `User` nhưng không cần hồ sơ học sinh/giáo viên). Nếu cho `Student` và `Teacher` kế thừa `User`, mọi thay đổi ở lớp bảo mật sẽ kéo theo bảng học vụ.
2. Thuộc tính và vòng đời khác nhau: `Student` gắn với `SchoolClass` và `AcademicYear` (thay đổi theo từng năm học từ Khối 10 đến 12), còn `Teacher` gắn với mã giáo viên và tổ bộ môn. Dùng Composition cho phép tạo hồ sơ học sinh/lớp học trước rồi liên kết tài khoản sau mà không phải ghép vào một bảng cha cồng kềnh.
3. Tránh `BasePersonService` dư thừa: quản lý lớp/học sinh (`AcademicService`) và kiểm tra điều kiện mượn sách khác nhau về nghiệp vụ, nếu gom chung sẽ phát sinh các nhánh `if (type === 'STUDENT')`.
4. Đa hình gọn qua `IBorrowerProfile`: `BorrowingService` kiểm tra tư cách mượn của học sinh và giáo viên qua giao diện chung `IBorrowerProfile`:
   - `getPolicyGroup(): BorrowerPolicyGroup`: `Student` trả về `BorrowerPolicyGroup.STUDENT` (áp dụng thống nhất cho Khối 10-12 THPT); `Teacher` trả về `BorrowerPolicyGroup.TEACHER`.
   - `canBorrow(): boolean`: kiểm tra điều kiện hồ sơ theo `BR-02` (`Student` phải thuộc `SchoolClass` trong `AcademicYear` đang hoạt động và có thẻ `ACTIVE`).
   - `getCardNumber(): LibraryCardNumber`: trả về số thẻ thư viện của người mượn.

## 3. Thiết kế hướng đối tượng (OOD) và nguyên lý SOLID

### 3.1. Tính đóng gói (Encapsulation) trên Domain Entities

Các Domain Entity tự giữ quy tắc chuyển trạng thái qua phương thức miền thay vì giao toàn bộ logic cập nhật bản ghi cho service:

| Entity | Phương thức miền | Quy tắc bất biến được đóng gói (`BR`) |
| --- | --- | --- |
| `BookCopy` | `reserve()` | Chỉ cho giữ chỗ khi `status === Available`; chuyển sang `Reserved`. Chặn nếu sách đang `Borrowed`, `Damaged` hoặc `Lost`. |
| `BookCopy` | `releaseReservation()` | Chuyển từ `Reserved` về `Available` khi hết hạn giữ chỗ hoặc yêu cầu bị hủy trước khi giao. |
| `BookCopy` | `markBorrowed()` | Chỉ cho giao mượn khi `status === Available` hoặc `status === Reserved` (`BR-03`); chuyển sang `Borrowed`. |
| `BookCopy` | `returnWithCondition(condition)` | Cập nhật `physicalCondition` và đồng bộ `status` theo `BR-07`: `GOOD` hoặc `WORN` về `Available`, `DAMAGED` sang `Damaged`, `LOST` sang `Lost`. |
| `BorrowRequest` | `approve(reviewerId, now)` | Chỉ duyệt khi `status === Pending`; chuyển sang `Approved`, lưu người duyệt và thời điểm duyệt. |
| `BorrowRequest` | `reject(reviewerId, reason)` | Chỉ từ chối khi `status === Pending` và `reason` không rỗng; chuyển sang `Rejected`. |
| `BorrowRequest` | `cancel(requesterId)` | Chỉ người tạo yêu cầu và khi `status === Pending` mới được hủy (`FR-04.1`); chuyển sang `Cancelled`. |
| `BorrowTransaction` | `returnItem(copyId, condition, returnDate)` | Tìm `BorrowItem` theo `copyId`, chặn trả trùng nếu `returnedAt != null` (`BR-05`), cập nhật `BorrowItemStatus` (`Returned`, `Damaged`, `Lost`) và `returnedAt`. Khi toàn bộ item kết thúc, tự chuyển `BorrowTransaction.status` sang `Returned` (hoặc `Lost`). |
| `BorrowTransaction` | `requestRenewal(requesterId)` | Chỉ người mượn hợp lệ và khi `status === Borrowed` và `renewalRequestStatus !== PENDING` mới gửi được yêu cầu gia hạn (`FR-04.5`). |
| `BorrowTransaction` | `approveRenewal(librarianId, extraDays, maxRenewals)` | Thủ thư duyệt khi `renewalRequestStatus === PENDING`, `status === Borrowed` và `renewCount < maxRenewals` (`BR-06`), tăng `renewCount` và cộng `extraDays` vào `dueDate`. |
| `BorrowTransaction` | `rejectRenewal(librarianId, reason)` | Thủ thư từ chối khi `renewalRequestStatus === PENDING`; chuyển `renewalRequestStatus` sang `REJECTED`. |
| `BorrowTransaction` | `markOverdue(now)` | Chỉ chuyển `Borrowed` sang `Overdue` khi `now > dueDate`. |
| `BorrowTransaction` | `markLost()` | Chuyển `Borrowed` hoặc `Overdue` sang `Lost` khi xác nhận toàn bộ giao dịch bị mất. |

### 3.2. Đánh giá 5 nguyên lý SOLID

| Nguyên lý | Nền tảng ban đầu | Cách áp dụng hiện tại |
| --- | --- | --- |
| Single Responsibility (SRP) | `LoansService` (`loans.service.ts`) gộp DTO serialization, truy vấn Prisma, transaction CSDL và phát sự kiện. | `BorrowingController` nhận HTTP, kiểm tra RBAC và validate DTO; Domain Entities giữ luật chuyển trạng thái; `BorrowingService` điều phối use case; Repository Adapters lo truy vấn Prisma; Event Listeners ghi `Notification` và `AuditLog`. |
| Open/Closed (OCP) | `BorrowingPolicyFactory` gắn cứng 3 lớp chiến lược theo `ReaderType`. | `IBorrowPolicyStrategy` kết hợp `ConfigurableBorrowPolicyStrategy` đọc `LibraryPolicy` theo `BorrowerPolicyGroup` (`STUDENT`, `TEACHER`). Thêm nhóm đối tượng mới hoặc luật kiểm tra mới chỉ cần mở rộng cấu hình hoặc Strategy mới mà không sửa `BorrowingService`. |
| Liskov Substitution (LSP) | Các lớp `IFineCalculationStrategy` và `ILoanState` tuân thủ hợp đồng cha. | `Student` và `Teacher` đều cài đặt đầy đủ `IBorrowerProfile` (`getPolicyGroup()`, `canBorrow()`, `getCardNumber()`). `BorrowingService` và `IBorrowPolicyStrategy` làm việc đồng nhất qua interface mà không cần `instanceof`. |
| Interface Segregation (ISP) | `IBookRepository` gộp tìm kiếm, chi tiết và cập nhật hàng loạt; nhiều module chưa có port riêng. | Tách 7 Repository Port theo từng Aggregate (`IUserRepository`, `IAcademicRepository`, `IBookCatalogRepository`, `IBookCopyRepository`, `IBorrowRequestRepository`, `IBorrowTransactionRepository`, `IPolicyRepository`) cộng `IUnitOfWork`. |
| Dependency Inversion (DIP) | `IBookRepository` import kiểu Prisma; `LoansService` và `PortalService` inject thẳng `PrismaService`. | Domain Entities, Value Objects, Enums, `IBorrowPolicyStrategy` và Repository Ports viết bằng TypeScript thuần ở `core/domain/` (0 import `@nestjs/*` hoặc `@prisma/client`). Tầng Data Access hiện thực các port này. |

### 3.3. Năm Design Patterns được dùng và lý do bỏ phần thừa

Hệ thống áp dụng đúng 5 pattern phục vụ cho phần nghiệp vụ biến thiên và ranh giới tầng:

1. Repository Pattern: che giấu Prisma ORM phía sau các port (`IBookCatalogRepository`, `IBookCopyRepository`, `IBorrowRequestRepository`, `IBorrowTransactionRepository`, `IPolicyRepository`, `IAcademicRepository`, `IUserRepository`), giúp unit test nghiệp vụ mượn trả bằng in-memory mock không cần NeonDB.
2. Dependency Injection: dùng IoC container của NestJS tiêm concrete repository và strategy qua Symbol token ở `*.module.ts`.
3. Strategy Pattern: `IBorrowPolicyStrategy` (`ConfigurableBorrowPolicyStrategy`) đọc quy tắc từ `LibraryPolicy` theo `BorrowerPolicyGroup` (`STUDENT`, `TEACHER`), tránh rải `if/else` hạn mức trong `BorrowingService`.
4. Factory Pattern: `DomainIdFactory` sinh mã nghiệp vụ (`BK-*`, `CP-*`, `BR-*`, `BT-*`, `NT-*`, `AL-*`) và số thẻ `LibraryCardNumber`.
5. Observer / Domain Events: sau khi `BorrowRequest` được duyệt/từ chối hoặc `BorrowTransaction` phát sinh/trả/gia hạn/quá hạn, `BorrowingService` phát sự kiện để `NotificationEventListener` tạo `Notification` (`FR-06.1`) và `AuditLogEventListener` ghi `AuditLog` (`BR-10`).

Các pattern không đưa vào để tránh dư thừa gồm `AbstractFactory` (chỉ có một backend persistence là Prisma + PostgreSQL), `BaseRepository<T>`/`BaseService<T>` generic (mỗi aggregate cần truy vấn khóa giao dịch riêng như `SKIP LOCKED` hoặc đếm bản sao trống), và tách `State` class rời bên ngoài khi Entity đã tự đóng gói phương thức chuyển trạng thái.

## 4. Biểu đồ lớp chi tiết (Mermaid Class Diagrams)

### 4.1. Diagram 1: Core Domain Model & Entity Class Diagram

Sơ đồ cấu trúc tĩnh tầng Domain thuần TypeScript gồm các Domain Entities, phương thức bảo vệ bất biến, Value Objects, Enums, `IBorrowerProfile` và quan hệ giữa chúng.

```mermaid
classDiagram
    class AccountStatus {
        <<enumeration>>
        ACTIVE
        LOCKED
        INACTIVE
    }

    class BorrowerPolicyGroup {
        <<enumeration>>
        STUDENT
        TEACHER
    }

    class BookCopyStatus {
        <<enumeration>>
        Available
        Reserved
        Borrowed
        Damaged
        Lost
    }

    class PhysicalCondition {
        <<enumeration>>
        GOOD
        WORN
        DAMAGED
        LOST
    }

    class BorrowRequestStatus {
        <<enumeration>>
        Pending
        Approved
        Rejected
        Cancelled
    }

    class BorrowTransactionStatus {
        <<enumeration>>
        Borrowed
        Returned
        Overdue
        Lost
    }

    class BorrowItemStatus {
        <<enumeration>>
        Borrowed
        Returned
        Damaged
        Lost
    }

    class NotificationType {
        <<enumeration>>
        INFO
        SUCCESS
        WARNING
        ERROR
    }

    class LibraryCardNumber {
        <<valueObject>>
        -value: string
        +getValue() string
        +equals(other: LibraryCardNumber) boolean
    }

    class CopyBarcode {
        <<valueObject>>
        -value: string
        +getValue() string
        +equals(other: CopyBarcode) boolean
    }

    class IBorrowerProfile {
        <<interface>>
        +getPolicyGroup() BorrowerPolicyGroup
        +canBorrow() boolean
        +getCardNumber() LibraryCardNumber
    }

    class User {
        -id: string
        -email: string
        -fullName: string
        -passwordHash: string
        -status: AccountStatus
        +isActive() boolean
        +hasPermission(code: string) boolean
        +lock() void
        +activate() void
    }

    class Role {
        -id: string
        -code: string
        -name: string
        +hasPermission(code: string) boolean
    }

    class Permission {
        -id: string
        -code: string
        -description: string
    }

    class AcademicYear {
        -id: string
        -name: string
        -startDate: Date
        -endDate: Date
        -isCurrent: boolean
        +isActiveOn(date: Date) boolean
    }

    class SchoolClass {
        -id: string
        -academicYearId: string
        -name: string
        -gradeLevel: number
        +assertValidHighSchoolGrade(grade: number) void
        +isActiveClass() boolean
    }

    class Student {
        -id: string
        -userId: string
        -schoolClassId: string
        -studentCode: string
        -cardNumber: LibraryCardNumber
        -gradeLevel: number
        -academicActive: boolean
        +getPolicyGroup() BorrowerPolicyGroup
        +canBorrow() boolean
        +getCardNumber() LibraryCardNumber
    }

    class Teacher {
        -id: string
        -userId: string
        -teacherCode: string
        -department: string
        -cardNumber: LibraryCardNumber
        -cardActive: boolean
        +getPolicyGroup() BorrowerPolicyGroup
        +canBorrow() boolean
        +getCardNumber() LibraryCardNumber
    }

    class Book {
        -id: string
        -title: string
        -isbn: string
        -publishYear: number
        -categoryId: string
        -publisherId: string
        -recommendedGradeMin: number
        -recommendedGradeMax: number
    }

    class Author {
        -id: string
        -name: string
    }

    class Publisher {
        -id: string
        -name: string
    }

    class Category {
        -id: string
        -name: string
    }

    class BookCopy {
        -id: string
        -bookId: string
        -barcode: CopyBarcode
        -shelfLocation: string
        -status: BookCopyStatus
        -condition: PhysicalCondition
        +reserve() void
        +releaseReservation() void
        +markBorrowed() void
        +returnWithCondition(condition: PhysicalCondition) void
    }

    class BorrowRequest {
        -id: string
        -requesterUserId: string
        -status: BorrowRequestStatus
        -reviewerId: string
        -rejectionReason: string
        -requestedAt: Date
        -items: BorrowRequestItem[]
        +approve(reviewerId: string, now: Date) void
        +reject(reviewerId: string, reason: string) void
        +cancel(requesterId: string) void
    }

    class BorrowRequestItem {
        -id: string
        -borrowRequestId: string
        -bookId: string
        -quantity: number
        -assignedCopyId: string
    }

    class BorrowTransaction {
        -id: string
        -borrowerUserId: string
        -borrowRequestId: string
        -librarianId: string
        -borrowDate: Date
        -dueDate: Date
        -renewCount: number
        -renewalRequestStatus: RenewalRequestStatus
        -status: BorrowTransactionStatus
        -items: BorrowItem[]
        +returnItem(copyId: string, condition: PhysicalCondition, returnDate: Date) BorrowItemStatus
        +requestRenewal(requesterId: string) void
        +approveRenewal(librarianId: string, extraDays: number, maxRenewals: number) void
        +rejectRenewal(librarianId: string, reason: string) void
        +markOverdue(now: Date) void
        +markLost() void
    }

    class BorrowItem {
        -id: string
        -transactionId: string
        -bookCopyId: string
        -status: BorrowItemStatus
        -returnedAt: Date
        +markReturned(condition: PhysicalCondition, returnDate: Date) void
    }

    class LibraryPolicy {
        -id: string
        -policyGroup: BorrowerPolicyGroup
        -maxBorrowBooks: number
        -defaultBorrowDays: number
        -maxRenewals: number
        -renewExtraDays: number
        -reservationHoldDays: number
        +assertWithinLimit(currentActiveCount: number, requestedCount: number) void
    }

    class Notification {
        -id: string
        -recipientUserId: string
        -title: string
        -message: string
        -type: NotificationType
        -isRead: boolean
        +markAsRead() void
    }

    class AuditLog {
        -id: string
        -actorUserId: string
        -action: string
        -targetType: string
        -targetId: string
        -details: string
        -createdAt: Date
    }

    User "*" -- "*" Role : UserRole
    Role "*" -- "*" Permission : RolePermission
    User "1" --> "0..1" Student : profile
    User "1" --> "0..1" Teacher : profile

    AcademicYear "1" *-- "*" SchoolClass : contains
    SchoolClass "1" o-- "*" Student : enrolls
    Student ..|> IBorrowerProfile
    Teacher ..|> IBorrowerProfile
    Student --> LibraryCardNumber : holds
    Teacher --> LibraryCardNumber : holds

    Book "*" -- "*" Author : BookAuthor
    Book "*" --> "1" Category : categorizedIn
    Book "*" --> "1" Publisher : publishedBy
    Book "1" o-- "*" BookCopy : physicalCopies
    BookCopy --> CopyBarcode : identifiedBy

    BorrowRequest "1" *-- "1..*" BorrowRequestItem : contains
    BorrowRequestItem "*" --> "1" Book : requests
    BorrowTransaction "1" *-- "1..*" BorrowItem : contains
    BorrowItem "*" --> "1" BookCopy : borrows
    BorrowTransaction "0..1" --> "0..1" BorrowRequest : fulfills
    User "1" --> "*" BorrowRequest : submits
    User "1" --> "*" BorrowTransaction : borrows
    User "1" --> "*" Notification : receives
    User "1" --> "*" AuditLog : generates
```

### 4.2. Diagram 2: Application & Layered OOD Class Diagram

Sơ đồ phân tách phụ thuộc giữa `BorrowingController` (Presentation), `BorrowingService` (Application), tầng Domain thuần TypeScript (Repository Ports, `IBorrowPolicyStrategy`, `DomainIdFactory`, `DomainEventPublisher`) và tầng Infrastructure (`Prisma*Repository` cùng các Event Listeners).

```mermaid
classDiagram
    class BorrowingController {
        -borrowingService: BorrowingService
        +createRequest(dto: CreateBorrowRequestDto, user: AuthUser) Promise~BorrowRequestView~
        +reviewRequest(id: string, dto: ReviewRequestDto, user: AuthUser) Promise~BorrowRequestView~
        +checkout(dto: CheckoutBorrowDto, user: AuthUser) Promise~BorrowTransactionView~
        +returnItem(id: string, dto: ReturnBorrowItemDto, user: AuthUser) Promise~BorrowTransactionView~
        +renew(id: string, dto: RenewBorrowDto, user: AuthUser) Promise~BorrowTransactionView~
    }

    class BorrowingService {
        -requestRepo: IBorrowRequestRepository
        -transactionRepo: IBorrowTransactionRepository
        -copyRepo: IBookCopyRepository
        -academicRepo: IAcademicRepository
        -policyRepo: IPolicyRepository
        -policyStrategy: IBorrowPolicyStrategy
        -idFactory: DomainIdFactory
        -eventPublisher: DomainEventPublisher
        +createRequest(userId: string, bookIds: string[]) Promise~BorrowRequest~
        +approveRequest(requestId: string, librarianId: string) Promise~BorrowRequest~
        +rejectRequest(requestId: string, librarianId: string, reason: string) Promise~BorrowRequest~
        +checkout(input: CheckoutInput) Promise~BorrowTransaction~
        +returnItem(txId: string, copyId: string, condition: PhysicalCondition, librarianId: string) Promise~BorrowTransaction~
        +requestRenewal(txId: string, requesterId: string) Promise~BorrowTransaction~
        +reviewRenewal(txId: string, librarianId: string, approve: boolean, reason: string) Promise~BorrowTransaction~
    }

    class IBorrowPolicyStrategy {
        <<interface>>
        +validateBorrowEligibility(borrower: IBorrowerProfile, activeCount: number, requestedCount: number, policy: LibraryPolicy) void
        +calculateDueDate(borrowDate: Date, policy: LibraryPolicy) Date
        +validateRenewal(transaction: BorrowTransaction, policy: LibraryPolicy, hasPendingReservation: boolean) Date
    }

    class ConfigurableBorrowPolicyStrategy {
        +validateBorrowEligibility(borrower: IBorrowerProfile, activeCount: number, requestedCount: number, policy: LibraryPolicy) void
        +calculateDueDate(borrowDate: Date, policy: LibraryPolicy) Date
        +validateRenewal(transaction: BorrowTransaction, policy: LibraryPolicy, hasPendingReservation: boolean) Date
    }

    class DomainIdFactory {
        <<factory>>
        +createId(prefix: string) string
        +createLibraryCardNumber(year: number) LibraryCardNumber
        +createCopyBarcode(bookCode: string, sequence: number) CopyBarcode
    }

    class IBookCatalogRepository {
        <<interface>>
        +findById(bookId: string) Promise~Book~
        +search(filter: CatalogFilter) Promise~Book[]~
        +save(book: Book) Promise~void~
    }

    class IBookCopyRepository {
        <<interface>>
        +findById(copyId: string) Promise~BookCopy~
        +findAvailableByBookId(bookId: string) Promise~BookCopy~
        +countAvailableByBookId(bookId: string) Promise~number~
        +save(copy: BookCopy) Promise~void~
    }

    class IBorrowRequestRepository {
        <<interface>>
        +findById(requestId: string) Promise~BorrowRequest~
        +findPendingByBookId(bookId: string) Promise~BorrowRequest[]~
        +save(request: BorrowRequest) Promise~void~
    }

    class IBorrowTransactionRepository {
        <<interface>>
        +findById(transactionId: string) Promise~BorrowTransaction~
        +countActiveBorrowedCopies(userId: string) Promise~number~
        +hasActiveLoanForCopy(copyId: string) Promise~boolean~
        +save(transaction: BorrowTransaction) Promise~void~
    }

    class IPolicyRepository {
        <<interface>>
        +findByGroup(group: BorrowerPolicyGroup) Promise~LibraryPolicy~
        +save(policy: LibraryPolicy) Promise~void~
    }

    class IAcademicRepository {
        <<interface>>
        +findBorrowerProfileByUserId(userId: string) Promise~IBorrowerProfile~
        +findActiveAcademicYear() Promise~AcademicYear~
    }

    class PrismaBookCatalogRepository
    class PrismaBookCopyRepository
    class PrismaBorrowRequestRepository
    class PrismaBorrowTransactionRepository
    class PrismaPolicyRepository
    class PrismaAcademicRepository

    class DomainEventPublisher {
        <<interface>>
        +publish(event: DomainEvent) Promise~void~
    }

    class NestEventPublisher {
        -eventEmitter: EventEmitter2
        +publish(event: DomainEvent) Promise~void~
    }

    class NotificationEventListener {
        +onBorrowApproved(event: BorrowApprovedEvent) Promise~void~
        +onBorrowRejected(event: BorrowRejectedEvent) Promise~void~
        +onBorrowOverdue(event: BorrowOverdueEvent) Promise~void~
    }

    class AuditLogEventListener {
        +onCirculationChanged(event: DomainEvent) Promise~void~
    }

    class Notification {
        -id: string
        -recipientUserId: string
        -title: string
        -message: string
        -type: NotificationType
    }

    class AuditLog {
        -id: string
        -actorUserId: string
        -action: string
        -targetId: string
    }

    BorrowingController ..> BorrowingService : calls
    BorrowingService --> IBorrowRequestRepository : uses
    BorrowingService --> IBorrowTransactionRepository : uses
    BorrowingService --> IBookCopyRepository : uses
    BorrowingService --> IAcademicRepository : uses
    BorrowingService --> IPolicyRepository : uses
    BorrowingService --> IBorrowPolicyStrategy : evaluates
    BorrowingService --> DomainIdFactory : generatesIds
    BorrowingService --> DomainEventPublisher : emits
    BorrowingService ..> IBookCatalogRepository : optionalQuery

    ConfigurableBorrowPolicyStrategy ..|> IBorrowPolicyStrategy
    PrismaBookCatalogRepository ..|> IBookCatalogRepository
    PrismaBookCopyRepository ..|> IBookCopyRepository
    PrismaBorrowRequestRepository ..|> IBorrowRequestRepository
    PrismaBorrowTransactionRepository ..|> IBorrowTransactionRepository
    PrismaPolicyRepository ..|> IPolicyRepository
    PrismaAcademicRepository ..|> IAcademicRepository
    NestEventPublisher ..|> DomainEventPublisher

    DomainEventPublisher ..> NotificationEventListener : notifies
    DomainEventPublisher ..> AuditLogEventListener : notifies
    NotificationEventListener --> Notification : creates
    AuditLogEventListener --> AuditLog : records
```
