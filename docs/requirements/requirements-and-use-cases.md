# Phân tích Yêu cầu & Use Case: Hệ thống Quản lý Thư viện Trường Tiểu học & THCS

> [!NOTE]
> Tài liệu thuộc Giai đoạn 1 (Requirement Analysis) cho định hướng thiết kế lại **School Library Management System** (Trường Tiểu học & Trung học cơ sở). Các mô hình dưới đây mô tả thiết kế mục tiêu đang chờ thống nhất trước khi triển khai code ở Giai đoạn 5.

## 1. Đối chiếu Hiện trạng Codebase và Khoảng cách Nghiệp vụ

Hệ thống hiện có trong workspace (`backend/` và `frontend/`) được xây dựng cho ngữ cảnh thư viện đại học/công cộng với 2 nhóm tài khoản đăng nhập (`ADMIN`, `LIBRARIAN`) và bảng `Reader` phân loại `STUDENT | LECTURER | PUBLIC`. Khi chuyển sang nghiệp vụ **Trường Tiểu học & THCS**, 5 điểm cần tái cấu trúc cốt lõi gồm:

| Khía cạnh | Hiện trạng Codebase | Yêu cầu Thiết kế Mới (Tiểu học & THCS) |
| --- | --- | --- |
| Tác nhân (Actors) | `ADMIN`, `LIBRARIAN`; `Reader` không có tài khoản đăng nhập riêng thực thụ qua RBAC | 4 Actor có tài khoản & RBAC riêng: `Administrator`, `Librarian`, `Teacher`, `Student` (Tiểu học khối 1-5 & THCS khối 6-9) |
| Tổ chức học vụ | Không có lớp, khối, năm học | Mô hình hóa `AcademicYear`, `GradeLevel` (Tiểu học/THCS), `SchoolClass`, `Student`, `Teacher` |
| Danh mục vs Bản sao | Bảng `Book` gộp thông tin đầu sách và từng bản sao vật lý (`code = BK-*`, `author`/`category` là chuỗi) | Tách biệt `Book` (đầu sách), `Author`, `Publisher`, `Category`, `BookAuthor`, và `BookCopy` (bản sao vật lý có mã định danh, trạng thái, tình trạng vật lý) |
| Quy trình mượn trả | Dùng chung `Reservation` + `Loan` với ít trạng thái (`BORROWED`, `OVERDUE`, `RETURNED`) | Tách 3 vòng đời trạng thái độc lập: `BorrowRequest`, `BorrowTransaction`, `BookCopy` |
| Chính sách & Kiến trúc | Chính sách mượn/phạt hardcode trong Strategy; `IBookRepository` import kiểu `@prisma/client` | Chính sách lưu trong cấu hình (`LibraryPolicy`), có thể hiệu chỉnh theo nhóm đối tượng; Domain Entity & Repository Port thuần TypeScript, không phụ thuộc ORM |

---

## 2. Phân tích Tác nhân & Phân quyền RBAC (4 Actors)

Mỗi tài khoản (`User`) gắn với một hoặc nhiều vai trò (`Role`) thông qua `UserRole`, và mỗi `Role` sở hữu tập quyền (`Permission`). Backend bắt buộc xác thực JWT (`Authentication`) và kiểm tra quyền (`Authorization` theo `Permission` / `Role` + kiểm tra quyền sở hữu dữ liệu) trên từng endpoint và service.

### 2.1. Vai trò và Đặc thù Người dùng

1. **Administrator (Quản trị viên)**: Cấu hình hệ thống, quản lý tài khoản/vai trò/quyền, quản lý năm học, khối/lớp học, hồ sơ học sinh/giáo viên/thủ thư, chính sách mượn trả, nhật ký hệ thống (`AuditLog`), báo cáo tổng quan.
2. **Librarian (Thủ thư)**: Vận hành nghiệp vụ thư viện hàng ngày: danh mục đầu sách (`Book`, `Author`, `Publisher`, `Category`), nhập và theo dõi từng bản sao (`BookCopy`), duyệt/từ chối `BorrowRequest`, giao sách (`BorrowTransaction`), xác nhận trả sách, gia hạn, theo dõi quá hạn, ghi nhận sách hỏng/mất, xem thống kê mượn trả.
3. **Teacher (Giáo viên)**: Đăng nhập, cập nhật thông tin cá nhân, tra cứu sách & xem số bản sao khả dụng, gửi `BorrowRequest`, xem sách đang mượn, gửi yêu cầu gia hạn, xem lịch sử mượn trả và thông báo.
4. **Student (Học sinh Tiểu học & THCS)**:
   - Hồ sơ gắn với `SchoolClass` (Khối 1-5: Tiểu học; Khối 6-9: THCS) và `AcademicYear`.
   - Giao diện phân biệt theo cấp học: học sinh Tiểu học dùng giao diện trực quan (card lớn, ít trường nhập liệu, nhãn trạng thái dễ hiểu); học sinh THCS dùng bộ lọc đầy đủ hơn.
   - Quyền hạn giới hạn ở cổng tự phục vụ: tra cứu sách, xem số bản khả dụng, gửi yêu cầu mượn, theo dõi hạn trả, gửi yêu cầu gia hạn, xem lịch sử và thông báo quá hạn. Tuyệt đối không truy cập API quản trị hay nghiệp vụ thủ thư.

### 2.2. Ma trận Quyền Truy cập (Permission Matrix)

| Mã quyền (`Permission.code`) | Mô tả nghiệp vụ | Administrator | Librarian | Teacher | Student |
| --- | --- | :---: | :---: | :---: | :---: |
| `auth:profile` | Xem/sửa hồ sơ cá nhân, đổi mật khẩu | X | X | X | X |
| `user:manage` | Tạo/khóa tài khoản, gán Role/Permission | X | - | - | - |
| `academic:manage` | Quản lý Năm học, Khối, Lớp, HS, GV | X | Xem | - | - |
| `policy:manage` | Cấu hình hạn mức mượn, số ngày mượn, gia hạn | X | Xem | - | - |
| `catalog:read` | Tra cứu đầu sách, tác giả, NXB, thể loại | X | X | X | X |
| `catalog:manage` | Tạo/sửa/ẩn Đầu sách, Tác giả, NXB, Thể loại | - | X | - | - |
| `inventory:manage` | Thêm/cập nhật bản sao (`BookCopy`), tình trạng vật lý | - | X | - | - |
| `borrow-request:create` | Gửi và hủy `BorrowRequest` của chính mình | - | - | X | X |
| `borrow-request:review` | Duyệt / từ chối `BorrowRequest` | - | X | - | - |
| `circulation:checkout` | Giao sách, tạo `BorrowTransaction` | - | X | - | - |
| `circulation:return` | Xác nhận trả sách, ghi nhận hỏng/mất | - | X | - | - |
| `circulation:renew` | Yêu cầu gia hạn (GV/HS gửi) & duyệt gia hạn (Thủ thư) | - | Duyệt | Gửi/Xem | Gửi/Xem |
| `circulation:read-own` | Xem giao dịch và lịch sử mượn trả của bản thân | - | - | X | X |
| `circulation:read-all` | Xem toàn bộ giao dịch mượn trả, danh sách quá hạn | X | X | - | - |
| `notification:read-own` | Đọc thông báo cá nhân | X | X | X | X |
| `report:read` | Xem dashboard & báo cáo hoạt động thư viện | X | X | - | - |
| `audit:read` | Xem lịch sử thao tác hệ thống (`AuditLog`) | X | - | - | - |

---

## 3. Yêu cầu Chức năng (Functional Requirements)

| Module | Mã | Yêu cầu chức năng |
| --- | --- | --- |
| **M1: Auth & User** | `FR-01.1` | Đăng nhập, đăng xuất bằng JWT stateless; kiểm tra trạng thái hoạt động của tài khoản (`ACTIVE` / `LOCKED` / `INACTIVE`). |
| | `FR-01.2` | Đổi mật khẩu, xem và cập nhật thông tin cá nhân an toàn. |
| | `FR-01.3` | Quản lý tài khoản, vai trò (`Role`), quyền (`Permission`) và kích hoạt/khóa tài khoản (chỉ Administrator). |
| **M2: Catalog** | `FR-02.1` | CRUD Đầu sách (`Book`), Tác giả (`Author`, quan hệ N-N `BookAuthor`), Nhà xuất bản (`Publisher`), Thể loại (`Category`). |
| | `FR-02.2` | Tìm kiếm và lọc đầu sách theo tiêu đề, tác giả, thể loại, độ tuổi/khối lớp khuyến nghị và tình trạng còn bản sao. |
| **M3: Inventory** | `FR-03.1` | Quản lý từng bản sao vật lý (`BookCopy`) gắn với một `Book`, có mã định danh/mã vạch duy nhất (`copyCode`), vị trí kệ và tình trạng vật lý (`GOOD`, `WORN`, `DAMAGED`, `LOST`). |
| | `FR-03.2` | Tách biệt hoàn toàn số lượng đầu sách (`Book`) với tổng số bản sao và số bản sao khả dụng (`Available`) của đầu sách đó. |
| | `FR-03.3` | Theo dõi chặt chẽ 5 trạng thái bản sao: `Available`, `Reserved`, `Borrowed`, `Damaged`, `Lost`. |
| **M4: Borrowing & Returning** | `FR-04.1` | Giáo viên/Học sinh gửi `BorrowRequest` cho một hoặc nhiều đầu sách; hỗ trợ tự hủy khi còn `Pending`. |
| | `FR-04.2` | Thủ thư duyệt (`Approved`) hoặc từ chối (`Rejected`, kèm lý do); khi duyệt, hệ thống giữ chỗ bản sao (`Available` -> `Reserved`) hoặc gắn bản sao dự kiến. |
| | `FR-04.3` | Giao sách tại quầy: tạo `BorrowTransaction` (`Borrowed`) và `BorrowItem`, chuyển `BookCopy` sang `Borrowed` trong cùng Database Transaction. |
| | `FR-04.4` | Xác nhận trả sách (từng cuốn hoặc toàn bộ): cập nhật `BorrowItem`, tính lại trạng thái `BorrowTransaction` (`Returned`), chuyển `BookCopy` về `Available` hoặc `Damaged`/`Lost`. |
| | `FR-04.5` | Gia hạn sách (`Renewal`): kiểm tra hạn mức số lần gia hạn theo chính sách cấu hình và điều kiện chưa quá hạn/chưa có người khác chờ giữ chỗ. |
| | `FR-04.6` | Phát hiện và đánh dấu quá hạn (`Borrowed` -> `Overdue`), đồng thời ghi nhận xử lý sách hỏng hoặc mất kèm biên bản/bồi thường theo cấu hình. |
| **M5: Reader & Academic** | `FR-05.1` | Quản lý Năm học (`AcademicYear`), Khối lớp (`1..9` phân cấp `PRIMARY` / `SECONDARY`), Lớp học (`SchoolClass`). |
| | `FR-05.2` | Quản lý hồ sơ Học sinh (`Student`: mã HS, thẻ thư viện, lớp/niên khóa), Giáo viên (`Teacher`: mã GV, tổ bộ môn, thẻ thư viện) và lịch sử mượn trả. |
| **M6: Notification** | `FR-06.1` | Phát sinh thông báo tự động khi: yêu cầu mượn được duyệt/từ chối, xác nhận giao sách, sắp đến hạn trả, quá hạn, xác nhận trả sách. |
| | `FR-06.2` | Người dùng xem danh sách thông báo và đánh dấu đã đọc. |
| **M7: Dashboard & Reporting** | `FR-07.1` | Thống kê tổng quan: tổng đầu sách, tổng bản sao, số bản sao `Available`, số bản sao `Borrowed`, số lượng quá hạn. |
| | `FR-07.2` | Biểu đồ/bảng thống kê mượn trả theo thời gian, top đầu sách được mượn nhiều, danh sách bạn đọc/sách đang quá hạn. |

---

## 4. Quy tắc Nghiệp vụ Bắt buộc (Business Rules)

1. **`BR-01` Tài khoản hoạt động**: Chỉ `User` có trạng thái `ACTIVE` mới được đăng nhập và gửi yêu cầu mượn hoặc nhận sách.
2. **`BR-02` Hồ sơ bạn đọc hợp lệ**: Học sinh (`Student`) phải thuộc một `SchoolClass` trong `AcademicYear` đang hoạt động (hoặc giáo viên có trạng thái thẻ hợp lệ) mới được mượn sách.
3. **`BR-03` Điều kiện bản sao khi giao sách**: Chỉ `BookCopy` có trạng thái `Available` (hoặc `Reserved` cho đúng `BorrowRequest` đang được giao) mới được phép giao mượn.
4. **`BR-04` Độc quyền giao dịch**: Một `BookCopy` không thể đồng thời nằm trong hai `BorrowItem` chưa trả (`Borrowed` / `Overdue`). Việc kiểm tra và khóa trạng thái thực hiện bên trong Database Transaction.
5. **`BR-05` Không trả trùng**: Không thể xác nhận trả một `BorrowItem` đã được ghi nhận trả (`returnedAt != null` hoặc trạng thái kết thúc).
6. **`BR-06` Điều kiện gia hạn**: Không thể gia hạn giao dịch đã `Returned` hoặc `Lost`, hoặc vượt quá số lần gia hạn tối đa trong `LibraryPolicy`.
7. **`BR-07` Đồng bộ trạng thái khi trả**: Khi trả bình thường, `BookCopy` trở về `Available`. Khi trả hỏng/mất, `BookCopy` chuyển sang `Damaged` hoặc `Lost` và ghi nhận thông tin xử lý vi phạm.
8. **`BR-08` Hạn mức cấu hình động**: Số sách tối đa được giữ cùng lúc, số ngày mượn mặc định, số lần gia hạn, số ngày giữ chỗ khi duyệt yêu cầu phải đọc từ bảng cấu hình `library_policies` theo nhóm đối tượng (`PRIMARY_STUDENT`, `SECONDARY_STUDENT`, `TEACHER`), không hardcode cứng.
9. **`BR-09` Ranh giới quyền lực**: Học sinh và Giáo viên không thể gọi bất kỳ API quản trị, quản lý kho hay duyệt/giao/nhận sách của Thủ thư và Quản trị viên.
10. **`BR-10` Lưu vết bất biến**: Không xóa vật lý dữ liệu `BorrowTransaction`, `BorrowItem`, `BorrowRequest` đã phát sinh; các thao tác nghiệp vụ nhạy cảm phải ghi nhận vào `AuditLog`.

---

## 5. Yêu cầu Phi chức năng (Non-Functional Requirements)

| Nhóm | Tiêu chí |
| --- | --- |
| **Security** | Băm mật khẩu bằng bcrypt/argon2; JWT có thời hạn ngắn; RBAC kiểm tra kép (`JwtAuthGuard` + `PermissionGuard`); DTO validation (`class-validator`, `whitelist: true`); chống SQL Injection qua ORM parameterized queries; giới hạn CORS; rate-limiting trên endpoint đăng nhập; không trả `passwordHash` hay stack trace ra response. |
| **Maintainability** | TypeScript strict mode, hạn chế `any`; kiến trúc Layered + Modular Monolith; Domain Entity thuần OOP độc lập framework/ORM; tuân thủ quy tắc đặt tên thống nhất. |
| **Reliability** | Xử lý lỗi tập trung (`DomainExceptionFilter` / `PrismaExceptionFilter`); Database Transaction cho mọi thao tác thay đổi trạng thái chéo bảng; unit tests kiểm chứng toàn bộ Domain Entities, State transitions và Business Rules. |
| **Usability** | Giao diện responsive cho cả desktop và tablet/màn hình nhỏ; phân biệt UI theo vai trò (Tiểu học: chữ rõ, màu sắc phân biệt trạng thái xanh/vàng/đỏ trực quan, thao tác ít bước; Thủ thư/Admin: bảng dữ liệu đầy đủ, tìm kiếm nhanh theo mã bản sao). |

---

## 6. Sơ đồ Use Case & Danh sách Use Case

### 6.1. Danh sách Use Case Trọng tâm

| Mã UC | Tên Use Case | Actor chính | Phân loại | Điều kiện tiên quyết | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| `UC-01` | Đăng nhập & Xem hồ sơ | Tất cả 4 Actors | Chính | Có tài khoản hợp lệ (`ACTIVE`) | Cấp JWT + tải giao diện đúng vai trò |
| `UC-02` | Quản lý Tài khoản & Phân quyền | Administrator | Chính | Đã đăng nhập quyền `user:manage` | Tạo/khóa `User`, gán `Role` |
| `UC-03` | Quản lý Năm học, Khối, Lớp, HS, GV | Administrator | Chính | Quyền `academic:manage` | Cập nhật niên khóa, lớp học, hồ sơ HS/GV |
| `UC-04` | Cấu hình Chính sách Thư viện | Administrator | Phụ | Quyền `policy:manage` | Cập nhật hạn mức mượn/gia hạn theo cấp |
| `UC-05` | Quản lý Đầu sách & Danh mục | Librarian | Chính | Quyền `catalog:manage` | Tạo/cập nhật `Book`, `Author`, `Publisher`, `Category` |
| `UC-06` | Quản lý Bản sao Vật lý (`BookCopy`) | Librarian | Chính | Đã có `Book` | Nhập bản sao, mã định danh, cập nhật tình trạng |
| `UC-07` | Tra cứu Sách & Xem Bản sao Khả dụng | Teacher, Student | Chính | Đã đăng nhập | Hiển thị danh sách đầu sách và số bản `Available` |
| `UC-08` | Gửi / Hủy Yêu cầu Mượn sách | Teacher, Student | Chính | Tài khoản `ACTIVE`, chưa vượt hạn mức | Tạo `BorrowRequest` (`Pending`) hoặc hủy (`Cancelled`) |
| `UC-09` | Duyệt / Từ chối Yêu cầu Mượn | Librarian | Chính | Có `BorrowRequest` trạng thái `Pending` | Chuyển `Approved` (giữ bản sao) hoặc `Rejected` + gửi thông báo |
| `UC-10` | Giao sách (`Checkout`) | Librarian | Chính | `BorrowRequest` đã duyệt hoặc mượn trực tiếp; bản sao `Available`/`Reserved` | Tạo `BorrowTransaction` (`Borrowed`), bản sao chuyển `Borrowed` |
| `UC-11` | Xác nhận Trả sách & Xử lý Hỏng/Mất | Librarian | Chính | `BorrowTransaction` đang `Borrowed` hoặc `Overdue` | Cập nhật `BorrowItem`, giải phóng bản sao (`Available`/`Damaged`/`Lost`) |
| `UC-12` | Gửi Yêu cầu & Duyệt Gia hạn Sách | Teacher, Student (gửi), Librarian (duyệt) | Chính | Giao dịch đang `Borrowed`, chưa hết lượt gia hạn | Bạn đọc gửi yêu cầu (`PENDING`); Thủ thư duyệt cập nhật `dueDate` mới hoặc từ chối + thông báo |
| `UC-13` | Theo dõi Quá hạn & Cảnh báo | Librarian | Phụ | Giao dịch vượt `dueDate` | Chuyển `Overdue` và gửi thông báo nhắc hạn |
| `UC-14` | Xem Báo cáo & Thống kê Thư viện | Administrator, Librarian | Chính | Quyền `report:read` | Hiển thị số liệu kho sách, lưu thông, quá hạn |
| `UC-15` | Nhận & Đọc Thông báo Hệ thống | Tất cả 4 Actors | Phụ | Có sự kiện nghiệp vụ liên quan | Xem thông báo và đánh dấu đã đọc |

### 6.2. Biểu đồ Use Case (Mermaid Use Case Diagram)

```mermaid
flowchart LR
    ADMIN(["Administrator"])
    LIB(["Librarian"])
    TEACH(["Teacher"])
    STUD(["Student<br/>(Tieu hoc / THCS)"])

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

---

## 7. Sơ đồ Trạng thái & Sơ đồ Hoạt động (State & Activity Diagrams)

### 7.1. Tách biệt 3 Vòng đời Trạng thái

Hệ thống tuyệt đối không dùng chung một enum trạng thái cho yêu cầu, giao dịch và bản sao vật lý.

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

### 7.2. Sơ đồ Hoạt động: Quy trình Mượn sách (Borrow Workflow)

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

### 7.3. Sơ đồ Hoạt động: Quy trình Trả sách & Xử lý Quá hạn / Hỏng / Mất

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
