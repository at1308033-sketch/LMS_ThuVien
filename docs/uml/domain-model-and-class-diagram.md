# Mô hình Miền Nghiệp vụ & Thiết kế Lớp (OOA / OOD): Hệ thống Quản lý Thư viện Trường THPT

> [!NOTE]
> Tài liệu thuộc Giai đoạn 2 và 3 (Object-Oriented Analysis & Design) của **High School Library Management System** (Trường THPT Khối 10-12), đồng bộ trực tiếp với [Tài liệu Yêu cầu & Use Case](../requirements/requirements-and-use-cases.md) và mã nguồn tại `backend/src/core/domain/`.

## 1. Đối chiếu Kiến trúc Ban đầu và Mô hình Miền THPT

Từ kiến trúc ban đầu dành cho thư viện công cộng/đại học, mô hình miền được chuẩn hóa hoàn toàn cho **Trường THPT (Khối 10, 11, 12)**:

| Khía cạnh | Nền tảng Ban đầu | Thiết kế Hiện hành (Trường THPT) |
| --- | --- | --- |
| Lược đồ dữ liệu | 10 bảng Prisma (`User`, `Supplier`, `Book` gộp bản sao vật lý, `Reader`, `Loan`, `Fine`). Chưa có năm học, khối, lớp. | 22 bảng, 10 Enum chuẩn 3NF: tách biệt danh mục (`Book`, `Author`, `Publisher`, `Category`) khỏi từng bản sao vật lý (`BookCopy`), và bổ sung tổ chức học vụ THPT (`AcademicYear`, `SchoolClass` Khối 10-12, `Student`, `Teacher`). |
| Tính đóng gói của Entity | Quy tắc nằm rải rác ở service hoặc `State` tách rời. | Domain Entities (`BookCopyEntity`, `BorrowRequestEntity`, `BorrowTransactionEntity`, `SchoolClassEntity`) đóng gói trực tiếp bất biến và chuyển trạng thái (`BR-01`..`BR-10`). |
| Độc lập tầng Miền (DIP) | `IBookRepository` import kiểu `@prisma/client`; nhiều service inject `PrismaService`. | Domain Entities, Value Objects, Enums và toàn bộ Repository Ports thuần TypeScript 100%, **0 import từ `@nestjs/*` hay `@prisma/client`**. |
| Chính sách mượn trả | Hardcode theo `STUDENT`, `LECTURER`, `PUBLIC`. | `LibraryPolicy` lưu cấu hình động trong CSDL theo 2 nhóm THPT (`STUDENT`, `TEACHER`), được đánh giá qua `IBorrowPolicyStrategy`. |

---

## 2. Phân tích Đối tượng Nghiệp vụ (Object-Oriented Analysis)

### 2.1. Bảng phân loại Khái niệm Miền Nghiệp vụ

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
| Catalog & Inventory | `Book` | Entity | Đầu sách thư mục (`title`, `isbn`, `publishYear`, `recommendedStage`, liên kết `Category` và `Publisher`), không đại diện cho một cuốn vật lý đơn lẻ. |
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

Trong thiết kế mục tiêu, `Student` và `Teacher` không kế thừa từ `User`, và cũng không tạo cây kế thừa chung như `BasePerson` hay `BasePersonService`. Quyết định này dựa trên 4 lý do kỹ thuật cụ thể:

1. **Tách biệt trách nhiệm xác thực và hồ sơ học vụ**: `User` chịu trách nhiệm đăng nhập, mật khẩu, khóa tài khoản và phân quyền RBAC (`Administrator` và `Librarian` cũng là `User` nhưng không phải người đi học hay giáo viên). Nếu cho `Student` và `Teacher` kế thừa `User`, mọi thay đổi ở lớp bảo mật sẽ kéo theo cấu trúc dữ liệu học vụ.
2. **Thuộc tính và vòng đời không tương đồng**: `Student` gắn chặt với `SchoolClass` và `AcademicYear` (thay đổi theo từng năm học, phân biệt `PRIMARY` và `SECONDARY`), trong khi `Teacher` gắn với mã giáo viên và tổ bộ môn. Việc dùng Composition/Association (`User "1" --> "0..1" Student`, `User "1" --> "0..1" Teacher`) cho phép quản trị viên tạo trước hồ sơ lớp học/học sinh rồi liên kết tài khoản đăng nhập sau mà không cần đa kế thừa hay bảng cha cồng kềnh.
3. **Tránh `BasePersonService` dư thừa**: Trong kiến trúc NestJS, nghiệp vụ quản lý lớp/học sinh (`AcademicService`) và nghiệp vụ kiểm tra tư cách mượn sách khác nhau hoàn toàn. Gom chung vào một `BasePersonService` tạo ra các phương thức ghi đè rỗng hoặc điều kiện rẽ nhánh `if (type === 'STUDENT')`.
4. **Đa hình gọn nhẹ qua `IBorrowerProfile`**: Để `BorrowingService` kiểm tra tư cách mượn của học sinh và giáo viên bằng cùng một luồng xử lý, cả `Student` và `Teacher` cùng cài đặt giao diện **`IBorrowerProfile`** với 3 phương thức tối thiểu:
   - `getPolicyGroup(): BorrowerPolicyGroup`: `Student` trả về `BorrowerPolicyGroup.STUDENT` (áp dụng thống nhất cho Khối 10-12 THPT); `Teacher` trả về `BorrowerPolicyGroup.TEACHER`.
   - `canBorrow(): boolean`: kiểm tra điều kiện hồ sơ theo `BR-02` (ví dụ `Student` phải thuộc `SchoolClass` trong `AcademicYear` đang hoạt động và có thẻ hợp lệ).
   - `getCardNumber(): LibraryCardNumber`: trả về số thẻ thư viện của người mượn.

---

## 3. Thiết kế Hướng đối tượng (OOD) và Nguyên tắc SOLID

### 3.1. Tính đóng gói (Encapsulation) trên Domain Entities

Khác với hiện trạng ở `LoansService` (nơi service điều phối trực tiếp các bản ghi dữ liệu Prisma), các Domain Entity trong thiết kế mới tự bảo vệ bất biến trạng thái qua phương thức nghiệp vụ riêng:

| Entity | Phương thức miền | Quy tắc bất biến được đóng gói (`BR`) |
| --- | --- | --- |
| `BookCopy` | `reserve()` | Chỉ cho phép giữ chỗ khi `status === Available`; chuyển sang `Reserved`. Chặn nếu sách đang `Borrowed`, `Damaged` hoặc `Lost`. |
| `BookCopy` | `releaseReservation()` | Chuyển từ `Reserved` về `Available` khi hết hạn giữ chỗ hoặc yêu cầu bị hủy trước khi giao. |
| `BookCopy` | `markBorrowed()` | Chỉ cho phép giao mượn khi `status === Available` hoặc `status === Reserved` (`BR-03`); chuyển sang `Borrowed`. |
| `BookCopy` | `returnWithCondition(condition)` | Cập nhật `physicalCondition` và đồng bộ `status` theo `BR-07`: `GOOD` hoặc `WORN` trở về `Available`, `DAMAGED` chuyển sang `Damaged`, `LOST` chuyển sang `Lost`. |
| `BorrowRequest` | `approve(reviewerId, now)` | Chỉ duyệt khi `status === Pending`; chuyển sang `Approved`, lưu người duyệt và thời điểm duyệt. |
| `BorrowRequest` | `reject(reviewerId, reason)` | Chỉ từ chối khi `status === Pending` và `reason` không rỗng; chuyển sang `Rejected`. |
| `BorrowRequest` | `cancel(requesterId)` | Chỉ người tạo yêu cầu và khi `status === Pending` mới được hủy (`FR-04.1`); chuyển sang `Cancelled`. |
| `BorrowTransaction` | `returnItem(copyId, condition, returnDate)` | Tìm đúng `BorrowItem` theo `copyId`, chặn trả trùng nếu `returnedAt != null` (`BR-05`), cập nhật `BorrowItemStatus` (`Returned`, `Damaged`, `Lost`) và `returnedAt`. Nếu toàn bộ item đã kết thúc, tự chuyển `BorrowTransaction.status` sang `Returned` (hoặc `Lost` nếu tất cả bị mất). |
| `BorrowTransaction` | `requestRenewal(requesterId)` | Chỉ người mượn hợp lệ và khi `status === Borrowed` và `renewalRequestStatus !== PENDING` mới gửi được yêu cầu gia hạn (`FR-04.5`). |
| `BorrowTransaction` | `approveRenewal(librarianId, extraDays, maxRenewals)` | Thủ thư duyệt khi `renewalRequestStatus === PENDING`, `status === Borrowed` và `renewCount < maxRenewals` (`BR-06`). Tăng `renewCount` và cộng `extraDays` vào `dueDate`. |
| `BorrowTransaction` | `rejectRenewal(librarianId, reason)` | Thủ thư từ chối khi `renewalRequestStatus === PENDING`; chuyển `renewalRequestStatus` sang `REJECTED`. |
| `BorrowTransaction` | `markOverdue(now)` | Chỉ chuyển `Borrowed` sang `Overdue` khi `now > dueDate`. |
| `BorrowTransaction` | `markLost()` | Chuyển `Borrowed` hoặc `Overdue` sang `Lost` khi xác nhận toàn bộ giao dịch bị mất. |

### 3.2. Đánh giá 5 Nguyên lý SOLID

| Nguyên lý | Hiện trạng Codebase | Cách áp dụng trong Thiết kế Mục tiêu |
| --- | --- | --- |
| **S**ingle Responsibility (SRP) | `LoansService` (`loans.service.ts`) tập trung cả DTO serialization, truy vấn Prisma, giao dịch CSDL và phát sự kiện trong cùng một service. | `BorrowingController` chỉ nhận HTTP, guard RBAC và validate DTO; Domain Entities giữ luật chuyển trạng thái; `BorrowingService` điều phối use case; Repository Adapters lo truy vấn Prisma; Event Listeners xử lý ghi `Notification` và `AuditLog`. |
| **O**pen/Closed (OCP) | `BorrowingPolicyFactory` định nghĩa cứng 3 lớp chiến lược theo `ReaderType`. Thay đổi hạn mức phải sửa code TS và deploy lại. | `IBorrowPolicyStrategy` kết hợp `ConfigurableBorrowPolicyStrategy` đọc `LibraryPolicy` theo `BorrowerPolicyGroup`. Khi mở rộng thêm nhóm đối tượng mới hoặc luật kiểm tra riêng (ví dụ chính sách mượn mùa hè), chỉ cần thêm cấu hình hoặc cài đặt `IBorrowPolicyStrategy` mới mà không sửa `BorrowingService`. |
| **L**iskov Substitution (LSP) | Các lớp `IFineCalculationStrategy` và `ILoanState` tuân thủ LSP khi không đòi kiểm tra `instanceof`. | `Student` và `Teacher` đều thực thi đầy đủ hợp đồng `IBorrowerProfile` (`getPolicyGroup()`, `canBorrow()`, `getCardNumber()`). `BorrowingService` và `IBorrowPolicyStrategy` xử lý đồng nhất qua `IBorrowerProfile` mà không cần rẽ nhánh theo kiểu cụ thể. |
| **I**nterface Segregation (ISP) | `repository.interface.ts` đã tách `IReadRepository` và `IWriteRepository`, nhưng `IBookRepository` gom chung tìm kiếm, chi tiết và cập nhật hàng loạt; nhiều module chưa dùng port interface riêng. | Tách nhỏ các Repository Port theo đúng nhu cầu từng Aggregate: `IBookCatalogRepository`, `IBookCopyRepository`, `IBorrowRequestRepository`, `IBorrowTransactionRepository`, `IPolicyRepository`, `IAcademicRepository`. Service chỉ phụ thuộc đúng port nó sử dụng. |
| **D**ependency Inversion (DIP) | `IBookRepository` import kiểu `Book`, `Prisma` từ `@prisma/client`; `LoansService` và `PortalService` inject thẳng `PrismaService`. | Toàn bộ Domain Entities, Value Objects, Enums, `IBorrowPolicyStrategy` và 6 Repository Ports nằm ở tầng Domain bằng TypeScript thuần, **0 import từ `@nestjs/*` hoặc `@prisma/client`**. Tầng Infrastructure (`PrismaBorrowTransactionRepository`, ...) hiện thực các port này và ánh xạ dữ liệu ORM sang Domain Entity. |

### 3.3. Lựa chọn Design Patterns và Chống Over-Engineering

Thiết kế giữ lại đúng 5 pattern giải quyết trực tiếp yêu cầu biến thiên và ranh giới kiến trúc của bài toán thư viện trường học:

1. **Repository Pattern**: Che giấu Prisma ORM phía sau các port nhỏ (`IBookCatalogRepository`, `IBookCopyRepository`, `IBorrowRequestRepository`, `IBorrowTransactionRepository`, `IPolicyRepository`, `IAcademicRepository`), giúp unit test toàn bộ nghiệp vụ mượn trả bằng in-memory mock mà không cần kết nối NeonDB.
2. **Dependency Injection**: Tận dụng IoC container của NestJS để tiêm các concrete repository và strategy thông qua interface/token ở Composition Root (`*.module.ts`), giữ tầng Domain không phụ thuộc framework.
3. **Strategy Pattern**: Dùng `IBorrowPolicyStrategy` (`ConfigurableBorrowPolicyStrategy`) để áp dụng quy tắc động từ bảng `LibraryPolicy` cho từng `BorrowerPolicyGroup` (`STUDENT`, `TEACHER`), tránh rải `if/else` kiểm tra hạn mức và số ngày gia hạn trong `BorrowingService`.
4. **Factory Pattern**: Giữ `DomainIdFactory` để sinh đồng nhất mã nghiệp vụ (`BK-*`, `CP-*`, `BR-*`, `BT-*`, `NT-*`, `AL-*`) và số thẻ `LibraryCardNumber`.
5. **Observer / Domain Events**: Khi `BorrowRequest` được duyệt/từ chối, `BorrowTransaction` được tạo/trả/gia hạn hoặc phát hiện quá hạn, `BorrowingService` phát sự kiện qua `DomainEventPublisher` để `NotificationEventListener` tạo `Notification` (`FR-06.1`) và `AuditLogEventListener` ghi `AuditLog` (`BR-10`).

Các pattern cố ý **không** đưa vào để tránh phình kiến trúc không cần thiết:

- **Không dùng `AbstractFactory`**: Hệ thống chỉ dùng một bộ persistence (Prisma + PostgreSQL) và một nhóm thực thể cố định; thêm `AbstractFactory` chỉ tạo thêm lớp trung gian không có biến thể thay thế.
- **Không dùng `BaseRepository<T>` hay `BaseService<T>` generic dùng chung**: Mỗi aggregate có truy vấn và khóa giao dịch đặc thù (ví dụ `IBookCopyRepository` cần đếm bản `Available` theo đầu sách, `IBorrowTransactionRepository` cần kiểm tra bản sao chưa trả trong transaction). Ép qua lớp cha generic khiến mọi lớp con phải gánh phương thức CRUD thừa hoặc ép kiểu phức tạp.
- **Không tách `State` class rời bên ngoài Entity**: Do `BookCopy`, `BorrowRequest` và `BorrowTransaction` đã đóng gói phương thức chuyển trạng thái trực tiếp trên chính thực thể, việc giữ thêm các lớp `ILoanState` / `IBookState` tách rời như codebase cũ sẽ lặp lại mô hình anemic domain.

---

## 4. Biểu đồ Lớp Chi tiết (Mermaid Class Diagrams)

### 4.1. Diagram 1: Core Domain Model & Entity Class Diagram

Mô tả cấu trúc tĩnh của tầng Domain thuần TypeScript: các Domain Entities cùng phương thức bảo vệ bất biến, Value Objects, Enums, giao diện `IBorrowerProfile` và quan hệ cấu thành / kết tập / liên kết.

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

Mô tả cách phân tách phụ thuộc giữa tầng Presentation/API (`BorrowingController`), tầng Application (`BorrowingService`), tầng Domain thuần TypeScript (Repository Ports, `IBorrowPolicyStrategy`, `DomainIdFactory`, `DomainEventPublisher`) và tầng Infrastructure (`Prisma*Repository` và các Event Listeners).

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
