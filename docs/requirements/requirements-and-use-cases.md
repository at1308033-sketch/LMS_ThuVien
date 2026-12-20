# Phân tích yêu cầu và Use Case: Hệ thống quản lý thư viện trường THPT

> [!NOTE]
> Tài liệu thuộc Giai đoạn 1 (Requirement Analysis) cho High School Library Management System (THPT Khối 10, 11, 12), đồng bộ với mã nguồn tại `backend/` và `frontend/`.

## 1. Đối chiếu nền tảng ban đầu và thiết kế trường THPT

Từ nền tảng ban đầu (2 vai trò `ADMIN`, `LIBRARIAN` và bảng `Book` gộp đầu sách với bản sao vật lý), hệ thống được thiết kế lại cho trường THPT (Khối 10-12) trên 5 khía cạnh chính:

| Khía cạnh | Nền tảng ban đầu | Thiết kế hiện hành (Trường THPT) |
| --- | --- | --- |
| Tác nhân (Actors) | `ADMIN`, `LIBRARIAN`; `Reader` đăng nhập đơn giản qua số thẻ | 4 Actor có tài khoản và RBAC riêng: `Administrator`, `Librarian`, `Teacher`, `Student` (Học sinh THPT Khối 10, 11, 12) |
| Tổ chức học vụ | Chưa có lớp, khối, năm học | Có `AcademicYear`, `SchoolClass` (Khối `10..12`), `Student`, `Teacher` |
| Danh mục và bản sao | Bảng `Book` gộp thông tin đầu sách và từng bản sao vật lý | Tách `Book` (đầu sách), `Author`, `Publisher`, `Category`, `BookAuthor`, và `BookCopy` (từng bản sao có `copyCode`, trạng thái, tình trạng vật lý) |
| Quy trình mượn trả | Dùng chung `Reservation` và `Loan` | Tách 3 vòng đời trạng thái: `BorrowRequest`, `BorrowTransaction`, `BookCopy` |
| Chính sách và kiến trúc | Chính sách mượn/phạt hardcode trong Strategy | Chính sách lưu trong bảng cấu hình `LibraryPolicy` (`STUDENT` và `TEACHER`); Domain Entity và Repository Port viết bằng TypeScript thuần |

## 2. Phân tích tác nhân và phân quyền RBAC

Mỗi tài khoản (`User`) gắn với một hoặc nhiều vai trò (`Role`) thông qua `UserRole`, mỗi `Role` sở hữu tập quyền (`Permission`). Backend xác thực JWT và kiểm tra quyền truy cập kèm quyền sở hữu dữ liệu trên từng endpoint và service.

### 2.1. Vai trò và đặc thù người dùng

1. Administrator (Quản trị viên): cấu hình hệ thống, quản lý tài khoản, vai trò, quyền, năm học, lớp học, hồ sơ học sinh/giáo viên/thủ thư, chính sách mượn trả, nhật ký `AuditLog` và báo cáo tổng quan.
2. Librarian (Thủ thư): quản lý đầu sách (`Book`, `Author`, `Publisher`, `Category`), theo dõi từng bản sao (`BookCopy`), duyệt/từ chối `BorrowRequest`, giao sách (`BorrowTransaction`), xác nhận trả sách, duyệt gia hạn, theo dõi quá hạn, ghi nhận sách hỏng/mất và xem thống kê mượn trả.
3. Teacher (Giáo viên): đăng nhập, cập nhật thông tin cá nhân, tra cứu sách và số bản sao khả dụng, gửi `BorrowRequest`, xem sách đang mượn, gửi yêu cầu gia hạn, xem lịch sử mượn trả và thông báo.
4. Student (Học sinh THPT Khối 10-12): gắn với `SchoolClass` (`gradeLevel` 10, 11 hoặc 12) và `AcademicYear` đang hoạt động. Học sinh dùng cổng tự phục vụ (`/portal/student`, `/search`) để tra cứu theo nhan đề, tác giả, thể loại, khối khuyến nghị (10-12), gửi/hủy yêu cầu mượn, theo dõi hạn trả, gửi đề nghị gia hạn chờ thủ thư duyệt, xem lịch sử và nhận thông báo quá hạn. Học sinh không có quyền gọi các API quản trị hay nghiệp vụ thủ thư.

### 2.2. Ma trận quyền truy cập

| Mã quyền (`Permission.code`) | Mô tả nghiệp vụ | Administrator | Librarian | Teacher | Student |
| --- | --- | :---: | :---: | :---: | :---: |
| `auth:profile` | Xem/sửa hồ sơ cá nhân, đổi mật khẩu | X | X | X | X |
| `user:manage` | Tạo/khóa tài khoản, gán Role/Permission | X | - | - | - |
| `academic:read` | Xem Năm học, Khối, Lớp, HS, GV | X | X | - | - |
| `academic:manage` | Tạo/sửa Năm học, Khối, Lớp, HS, GV (và Bulk Import) | X | - | - | - |
| `policy:read` | Xem hạn mức mượn, số ngày mượn, gia hạn | X | X | - | - |
| `policy:manage` | Cấu hình hạn mức mượn, số ngày mượn, gia hạn | X | - | - | - |
| `catalog:read` | Tra cứu đầu sách, tác giả, NXB, thể loại | X | X | X | X |
| `catalog:manage` | Tạo/sửa/ẩn Đầu sách, Tác giả, NXB, Thể loại | - | X | - | - |
| `inventory:manage` | Thêm/cập nhật bản sao (`BookCopy`), tình trạng vật lý | - | X | - | - |
| `borrow-request:create` | Gửi và hủy `BorrowRequest` của chính mình | - | - | X | X |
| `borrow-request:review` | Duyệt / từ chối `BorrowRequest` | - | X | - | - |
| `circulation:checkout` | Giao sách, tạo `BorrowTransaction` | - | X | - | - |
| `circulation:return` | Xác nhận trả sách, ghi nhận hỏng/mất | - | X | - | - |
| `circulation:renew-request` | Gửi đề nghị gia hạn mượn sách | - | - | X | X |
| `circulation:renew-review` | Duyệt / từ chối đề nghị gia hạn mượn sách | - | X | - | - |
| `circulation:read-own` | Xem giao dịch và lịch sử mượn trả của bản thân | - | - | X | X |
| `circulation:read-all` | Xem toàn bộ giao dịch mượn trả, danh sách quá hạn | X | X | - | - |
| `notification:read-own` | Đọc thông báo cá nhân | X | X | X | X |
| `report:read` | Xem dashboard và báo cáo hoạt động thư viện | X | X | - | - |
| `audit:read` | Xem lịch sử thao tác hệ thống (`AuditLog`) | X | - | - | - |

## 3. Yêu cầu chức năng

| Module | Mã | Yêu cầu chức năng |
| --- | --- | --- |
| Auth & User (`M1`) | `FR-01.1` | Đăng nhập, đăng xuất bằng JWT stateless; kiểm tra trạng thái tài khoản (`ACTIVE`, `LOCKED`, `INACTIVE`). |
| | `FR-01.2` | Đổi mật khẩu, xem và cập nhật thông tin cá nhân. |
| | `FR-01.3` | Quản lý tài khoản, vai trò (`Role`), quyền (`Permission`) và kích hoạt/khóa tài khoản (chỉ Administrator). |
| Catalog (`M2`) | `FR-02.1` | CRUD Đầu sách (`Book`), Tác giả (`Author`, quan hệ N-N `BookAuthor`), Nhà xuất bản (`Publisher`), Thể loại (`Category`). |
| | `FR-02.2` | Tìm kiếm và lọc đầu sách theo tiêu đề, tác giả, thể loại, khối lớp khuyến nghị và tình trạng còn bản sao. |
| Inventory (`M3`) | `FR-03.1` | Quản lý từng bản sao vật lý (`BookCopy`) gắn với một `Book`, có mã định danh duy nhất (`copyCode`), vị trí kệ và tình trạng vật lý (`GOOD`, `WORN`, `DAMAGED`, `LOST`). |
| | `FR-03.2` | Tách số lượng đầu sách (`Book`) với tổng số bản sao và số bản sao khả dụng (`Available`). |
| | `FR-03.3` | Theo dõi 5 trạng thái bản sao: `Available`, `Reserved`, `Borrowed`, `Damaged`, `Lost`. |
| Borrowing & Returning (`M4`) | `FR-04.1` | Giáo viên/Học sinh gửi `BorrowRequest` cho một hoặc nhiều đầu sách; tự hủy được khi còn `Pending`. |
| | `FR-04.2` | Thủ thư duyệt (`Approved`) hoặc từ chối (`Rejected`, kèm lý do); khi duyệt, hệ thống giữ chỗ bản sao (`Available` -> `Reserved`). |
| | `FR-04.3` | Giao sách tại quầy: tạo `BorrowTransaction` (`Borrowed`) và `BorrowItem`, chuyển `BookCopy` sang `Borrowed` trong cùng Database Transaction. |
| | `FR-04.4` | Xác nhận trả sách (từng cuốn hoặc toàn bộ): cập nhật `BorrowItem`, tính lại trạng thái `BorrowTransaction` (`Returned`), chuyển `BookCopy` về `Available`, `Damaged` hoặc `Lost`. |
| | `FR-04.5` | Gia hạn sách (`Renewal`): kiểm tra hạn mức số lần gia hạn theo chính sách cấu hình và điều kiện chưa quá hạn, chưa có người khác chờ giữ chỗ. |
| | `FR-04.6` | Phát hiện và đánh dấu quá hạn (`Borrowed` -> `Overdue`), ghi nhận xử lý sách hỏng hoặc mất kèm biên bản/bồi thường theo cấu hình. |
| Reader & Academic (`M5`) | `FR-05.1` | Quản lý Năm học (`AcademicYear`), Lớp học THPT (`SchoolClass` thuộc Khối 10, 11, 12). |
| | `FR-05.2` | Quản lý hồ sơ Học sinh (`Student`: mã HS, thẻ thư viện, lớp/niên khóa), Giáo viên (`Teacher`: mã GV, tổ bộ môn, thẻ thư viện) và lịch sử mượn trả. |
| Notification (`M6`) | `FR-06.1` | Phát sinh thông báo tự động khi yêu cầu mượn được duyệt/từ chối, xác nhận giao sách, sắp đến hạn trả, quá hạn, xác nhận trả sách. |
| | `FR-06.2` | Người dùng xem danh sách thông báo và đánh dấu đã đọc. |
| Dashboard & Reporting (`M7`) | `FR-07.1` | Thống kê tổng đầu sách, tổng bản sao, số bản sao `Available`, số bản sao `Borrowed` và số quá hạn. |
| | `FR-07.2` | Biểu đồ/bảng thống kê mượn trả theo thời gian, top đầu sách mượn nhiều, danh sách bạn đọc và sách đang quá hạn. |

## 4. Quy tắc nghiệp vụ bắt buộc (Business Rules)

1. `BR-01` (Tài khoản hoạt động): chỉ `User` có trạng thái `ACTIVE` mới được đăng nhập, gửi yêu cầu mượn hoặc nhận sách.
2. `BR-02` (Hồ sơ bạn đọc hợp lệ): Học sinh (`Student`) phải thuộc một `SchoolClass` trong `AcademicYear` đang hoạt động (hoặc giáo viên có thẻ hợp lệ) mới được mượn sách.
3. `BR-03` (Điều kiện bản sao khi giao sách): chỉ `BookCopy` có trạng thái `Available` (hoặc `Reserved` cho đúng `BorrowRequest` đang giao) mới được phép giao mượn.
4. `BR-04` (Độc quyền giao dịch): một `BookCopy` không thể đồng thời nằm trong hai `BorrowItem` chưa trả (`Borrowed` / `Overdue`). Việc kiểm tra và khóa trạng thái thực hiện trong Database Transaction.
5. `BR-05` (Không trả trùng): không thể xác nhận trả một `BorrowItem` đã ghi nhận trả (`returnedAt != null` hoặc trạng thái kết thúc).
6. `BR-06` (Điều kiện gia hạn): không thể gia hạn giao dịch đã `Returned` hoặc `Lost`, hoặc vượt quá số lần gia hạn tối đa trong `LibraryPolicy`.
7. `BR-07` (Đồng bộ trạng thái khi trả): khi trả bình thường, `BookCopy` trở về `Available`; khi trả hỏng hoặc mất, `BookCopy` chuyển sang `Damaged` hoặc `Lost` và ghi thông tin vi phạm.
8. `BR-08` (Hạn mức cấu hình động): số sách tối đa giữ cùng lúc, số ngày mượn mặc định, số lần gia hạn và số ngày giữ chỗ đọc từ bảng `library_policies` theo nhóm đối tượng THPT (`STUDENT`, `TEACHER`).
9. `BR-09` (Ranh giới quyền hạn): Học sinh và Giáo viên không được gọi API quản trị, quản lý kho hay duyệt/giao/nhận sách của Thủ thư và Quản trị viên.
10. `BR-10` (Lưu vết bất biến): không xóa vật lý `BorrowTransaction`, `BorrowItem`, `BorrowRequest` đã phát sinh; các thao tác nhạy cảm ghi nhận vào `AuditLog`.

## 5. Yêu cầu phi chức năng

| Nhóm | Tiêu chí |
| --- | --- |
| Security | Băm mật khẩu bằng bcrypt/argon2; JWT thời hạn ngắn; RBAC kiểm tra kép (`JwtAuthGuard` và `PermissionGuard`); DTO validation (`class-validator`, `whitelist: true`); tham số hóa truy vấn ORM; giới hạn CORS; rate-limiting đăng nhập; không trả `passwordHash` hay stack trace ra response. |
| Maintainability | TypeScript strict mode, hạn chế `any`; kiến trúc Layered + Modular Monolith; Domain Entity viết bằng TypeScript thuần, tách khỏi framework và ORM. |
| Reliability | Xử lý lỗi tập trung (`DomainExceptionFilter` và `PrismaExceptionFilter`); dùng Database Transaction cho thao tác cập nhật chéo bảng; có unit test kiểm chứng Domain Entities, chuyển trạng thái và Business Rules. |
| Usability | Giao diện full-width responsive cho desktop và tablet; tách giao diện theo 4 vai trò (Học sinh THPT lọc theo khối 10-12 và sách ôn thi; Giáo viên mượn tài liệu theo tổ bộ môn; Thủ thư/Admin tra cứu nhanh theo `copyCode`). |

## 6. Sơ đồ Use Case và danh sách Use Case

### 6.1. Danh sách Use Case trọng tâm

| Mã UC | Tên Use Case | Actor chính | Phân loại | Điều kiện tiên quyết | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| `UC-01` | Đăng nhập và xem hồ sơ | Tất cả 4 Actors | Chính | Có tài khoản hợp lệ (`ACTIVE`) | Cấp JWT và tải giao diện đúng vai trò |
| `UC-02` | Quản lý tài khoản và phân quyền | Administrator | Chính | Đã đăng nhập quyền `user:manage` | Tạo/khóa `User`, gán `Role` |
| `UC-03` | Quản lý năm học, khối, lớp, HS, GV | Administrator | Chính | Quyền `academic:manage` | Cập nhật niên khóa, lớp học, hồ sơ HS/GV |
| `UC-04` | Cấu hình chính sách thư viện | Administrator | Phụ | Quyền `policy:manage` | Cập nhật hạn mức mượn/gia hạn theo đối tượng |
| `UC-05` | Quản lý đầu sách và danh mục | Librarian | Chính | Quyền `catalog:manage` | Tạo/cập nhật `Book`, `Author`, `Publisher`, `Category` |
| `UC-06` | Quản lý bản sao vật lý (`BookCopy`) | Librarian | Chính | Đã có `Book` | Nhập bản sao, mã định danh, cập nhật tình trạng |
| `UC-07` | Tra cứu sách và xem bản sao khả dụng | Teacher, Student | Chính | Đã đăng nhập | Hiển thị danh sách đầu sách và số bản `Available` |
| `UC-08` | Gửi / hủy yêu cầu mượn sách | Teacher, Student | Chính | Tài khoản `ACTIVE`, chưa vượt hạn mức | Tạo `BorrowRequest` (`Pending`) hoặc hủy (`Cancelled`) |
| `UC-09` | Duyệt / từ chối yêu cầu mượn | Librarian | Chính | Có `BorrowRequest` trạng thái `Pending` | Chuyển `Approved` (giữ bản sao) hoặc `Rejected` + gửi thông báo |
| `UC-10` | Giao sách (`Checkout`) | Librarian | Chính | `BorrowRequest` đã duyệt hoặc mượn trực tiếp; bản sao `Available`/`Reserved` | Tạo `BorrowTransaction` (`Borrowed`), bản sao chuyển `Borrowed` |
| `UC-11` | Xác nhận trả sách và xử lý hỏng/mất | Librarian | Chính | `BorrowTransaction` đang `Borrowed` hoặc `Overdue` | Cập nhật `BorrowItem`, cập nhật bản sao (`Available`/`Damaged`/`Lost`) |
| `UC-12` | Gửi yêu cầu và duyệt gia hạn sách | Teacher, Student (gửi), Librarian (duyệt) | Chính | Giao dịch đang `Borrowed`, chưa hết lượt gia hạn | Bạn đọc gửi yêu cầu (`PENDING`); Thủ thư duyệt cập nhật `dueDate` mới hoặc từ chối + thông báo |
| `UC-13` | Theo dõi quá hạn và cảnh báo | Librarian | Phụ | Giao dịch vượt `dueDate` | Chuyển `Overdue` và gửi thông báo nhắc hạn |
| `UC-14` | Xem báo cáo và thống kê thư viện | Administrator, Librarian | Chính | Quyền `report:read` | Hiển thị số liệu kho sách, lưu thông, quá hạn |
| `UC-15` | Nhận và đọc thông báo hệ thống | Tất cả 4 Actors | Phụ | Có sự kiện nghiệp vụ liên quan | Xem thông báo và đánh dấu đã đọc |

### 6.2. Biểu đồ Use Case (Mermaid Use Case Diagram)

```mermaid
flowchart LR
    ADMIN(["Administrator"])
    LIB(["Librarian"])
    TEACH(["Teacher"])
    STUD(["Student<br/>(THPT Khoi 10-12)"])

    subgraph SYS["He thong Quan ly Thu vien Truong hoc (School LMS)"]
        UC01(("UC-01: Dang nhap & Ho so"))
        UC02(("UC-02: Quan ly User & RBAC"))
        UC03(("UC-03: Quan ly Nam hoc, Lop, HS, GV"))
        UC04(("UC-04: Cau hinh Chinh sach Thu vien"))
        UC05(("UC-05: Quan ly Dau sach & Danh muc"))
        UC06(("UC-06: Quan ly Ban sao BookCopy"))
        UC07(("UC-07: Tra cuu sach & So ban kha dung"))
        UC08(("UC-08: Gui / Huy Yeu cau muon"))
        UC09(("UC-09: Duyet / Tu choi Yeu cau muon"))
        UC10(("UC-10: Giao sach Checkout"))
        UC11(("UC-11: Xac nhan Tra sach"))
        UC11B(("UC-11b: Ghi nhan Hong / Mat"))
        UC12(("UC-12: Gia han muon sach"))
        UC13(("UC-13: Theo doi & Xu ly Qua han"))
        UC14(("UC-14: Xem Bao cao & Thong ke"))
        UC15(("UC-15: Nhan & Xem Thong bao"))
    end

    ADMIN --> UC01
    ADMIN --> UC02
    ADMIN --> UC03
    ADMIN --> UC04
    ADMIN --> UC14
    ADMIN --> UC15

    LIB --> UC01
    LIB --> UC05
    LIB --> UC06
    LIB --> UC09
    LIB --> UC10
    LIB --> UC11
    LIB --> UC12
    LIB --> UC13
    LIB --> UC14
    LIB --> UC15

    TEACH --> UC01
    TEACH --> UC07
    TEACH --> UC08
    TEACH --> UC12
    TEACH --> UC15

    STUD --> UC01
    STUD --> UC07
    STUD --> UC08
    STUD --> UC12
    STUD --> UC15

    UC08 -. "«include»" .-> UC07
    UC09 -. "«include»" .-> UC15
    UC10 -. "«include»" .-> UC06
    UC11 -. "«extend»" .-> UC11B
    UC13 -. "«include»" .-> UC15
```

## 7. Sơ đồ trạng thái và sơ đồ hoạt động

### 7.1. Ba vòng đời trạng thái tách biệt

Hệ thống tách riêng enum trạng thái cho yêu cầu mượn, giao dịch mượn và bản sao vật lý.

```mermaid
stateDiagram-v2
    direction LR
    state "BorrowRequest Status" as BR {
        [*] --> Pending
        Pending --> Approved: Thu thu duyet & giu ban sao
        Pending --> Rejected: Thu thu tu choi
        Pending --> Cancelled: Ban doc tu huy
    }

    state "BorrowTransaction Status" as BT {
        [*] --> Borrowed
        Borrowed --> Returned: Tra du tat ca ban sao
        Borrowed --> Overdue: Qua ngay hen tra (dueDate)
        Borrowed --> Lost: Ban doc bao mat sach
        Overdue --> Returned: Tra sach muon
        Overdue --> Lost: Chot mat sach
    }

    state "BookCopy Status" as BC {
        [*] --> Available
        Available --> Reserved: Giu cho yeu cau da duyet
        Reserved --> Borrowed: Giao sach tai quay
        Reserved --> Available: Het han giu / Huy giao
        Available --> Borrowed: Giao muon truc tiep
        Borrowed --> Available: Tra sach tinh trang tot
        Borrowed --> Damaged: Tra sach bi hu hong
        Borrowed --> Lost: Khong thu hoi duoc
        Damaged --> Available: Phuc hoi / Sua chua xong
    }
```

### 7.2. Sơ đồ hoạt động: quy trình mượn sách

```mermaid
flowchart TD
    S([Bat dau]) --> A[Hoc sinh / Giao vien tra cuu dau sach]
    A --> B{Con ban sao Available?}
    B -- Khong --> C[Thong bao tam het sach] --> Z([Ket thuc])
    B -- Co --> D[Gui BorrowRequest trang thai Pending]
    D --> E[Thu thu xem xet yeu cau]
    E --> F{Kiem tra han muc & ho so hop le?}
    F -- Khong dat --> G[Cap nhat Rejected + ghi ly do]
    G --> H[Gui thong bao tu choi] --> Z
    F -- Dat --> I[Cap nhat Approved + giu ban sao Reserved]
    I --> J[Gui thong bao den nhan sach]
    J --> K{Ban doc den nhan sach dung han?}
    K -- Khong --> L[Giai phong Reserved -> Available] --> Z
    K -- Co --> M[Thu thu thuc hien giao sach trong DB Transaction]
    M --> N[Tao BorrowTransaction Borrowed & chuyen BookCopy -> Borrowed]
    N --> O[Gui thong bao xac nhan muon thanh cong] --> Z
```

### 7.3. Sơ đồ hoạt động: quy trình trả sách và xử lý quá hạn / hỏng / mất

```mermaid
flowchart TD
    S([Bat dau]) --> A[Thu thu quet / nhap ma ban sao BookCopy]
    A --> B[Truy xuat BorrowItem & BorrowTransaction hien hanh]
    B --> C{Kiem tra tinh trang tra sach}
    C -- Mat sach --> D[Chuyen BookCopy -> Lost & BorrowTransaction -> Lost]
    D --> E[Ghi nhan bien ban mat sach / xu ly theo chinh sach]
    E --> N[Gui thong bao & ghi AuditLog] --> Z([Ket thuc])

    C -- Hu hong --> F[Chuyen BookCopy -> Damaged & ghi chu hu hai]
    F --> G{Kiem tra thoi han tra}
    C -- Binh thuong --> H[Chuyen BookCopy -> Available]
    H --> G

    G -- Dung han --> I[Danh dau BorrowItem da tra]
    G -- Qua han --> J[Danh dau tra muon & ghi nhan vi pham qua han]
    I --> K{Tat ca item trong giao dich da tra?}
    J --> K
    K -- Chua --> N
    K -- Roi --> M[Cap nhat BorrowTransaction -> Returned] --> N
```
