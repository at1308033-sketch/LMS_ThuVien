# Thiết kế Cơ sở dữ liệu & Sơ đồ ERD: Hệ thống Quản lý Thư viện Trường Tiểu học & THCS

> [!NOTE]
> Tài liệu thuộc **Giai đoạn 4 (Phase 4: Thiết kế CSDL Mục tiêu & Kế hoạch Chuyển đổi)** cho Hệ thống Quản lý Thư viện Trường Tiểu học & THCS (**School Library Management System**), triển khai trên **NeonDB PostgreSQL (Singapore - `sin1`)** qua **Prisma ORM 6**. Thiết kế này kế thừa và tái cấu trúc lược đồ hiện hành gồm 10 bảng trong [schema.prisma](../../backend/prisma/schema.prisma) để đáp ứng đầy đủ các thực thể, tác nhân, phân quyền RBAC và quy tắc nghiệp vụ (`BR-01`..`BR-10`) tại [requirements-and-use-cases.md](../requirements/requirements-and-use-cases.md), đồng thời đồng bộ với mô hình miền tại [domain-model-and-class-diagram.md](../uml/domain-model-and-class-diagram.md) và kiến trúc phân lớp tại [architecture-and-components.md](../architecture/architecture-and-components.md). Tài liệu chỉ mô tả đặc tả mục tiêu cho Giai đoạn 5 và chưa thay đổi mã nguồn hay schema hiện tại.

---

## 1. Tổng quan Chiến lược Thiết kế CSDL (PostgreSQL / NeonDB)

### 1.1. Chiến lược Chuẩn hóa 3NF (Third Normal Form)

Lược đồ hiện tại (`10` bảng) được xây dựng cho ngữ cảnh thư viện đại học/công cộng nên tồn tại 4 điểm phi chuẩn hóa hoặc gộp ngữ nghĩa khi áp dụng cho trường Tiểu học & THCS:

1. **Tách Đầu sách (`books`) khỏi Bản sao Vật lý (`book_copies`)**: Schema cũ gộp chung thông tin thư mục và bản sao vật lý vào bảng `books` (`code = BK-*`), khiến tên sách, tác giả, thể loại, ISBN bị lặp lại nếu thư viện có nhiều cuốn cùng một tựa. Thiết kế mục tiêu tách `books` (thông tin thư mục duy nhất theo đầu sách) và `book_copies` (từng cuốn vật lý có `copy_code`, vị trí kệ, tình trạng vật lý và trạng thái lưu thông riêng). Tổng số bản sao và số bản khả dụng (`AVAILABLE`) được tính động từ `book_copies` (`FR-03.2`), không lưu cột đếm dư thừa gây lệch dữ liệu.
2. **Chuẩn hóa quan hệ N-N và bảng tham chiếu danh mục**:
   - Tách `books.author` (chuỗi tự do) thành `authors` và bảng nối `book_authors` (hỗ trợ đồng tác giả và thứ tự tác giả `author_order`).
   - Tách `books.category` thành bảng `categories` (có `parent_id` hỗ trợ danh mục phân cấp) và bổ sung `publishers` cho nhà xuất bản.
   - Tách RBAC từ enum đơn trị `UserRole` (`ADMIN | LIBRARIAN`) thành 5 bảng chuẩn hóa: `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, hỗ trợ 4 tác nhân (`Administrator`, `Librarian`, `Teacher`, `Student`) và 17 mã quyền chi tiết.
3. **Tách Hồ sơ Bạn đọc Học vụ (`students`, `teachers`) khỏi Tài khoản Đăng nhập (`users`)**: Sử dụng mô hình kế thừa bảng lớp (Class Table Inheritance, quan hệ `1-0..1` qua `user_id`):
   - `users` chỉ lưu danh tính xác thực (`username`, `email`, `password_hash`, `full_name`, `status`) và phục vụ kiểm tra `BR-01`.
   - `students` lưu thuộc tính riêng của học sinh (`student_code`, `library_card_number`, `school_class_id`, `guardian_name`, `guardian_phone`) và gắn với tổ chức học vụ chuẩn hóa `academic_years` + `school_classes` (`grade_level` 1..9, `education_level`: `PRIMARY` | `SECONDARY`).
   - `teachers` lưu thuộc tính riêng của giáo viên (`teacher_code`, `library_card_number`, `department`, `phone`).
   - Việc `borrow_requests` và `borrow_transactions` tham chiếu tới `users.id` (thay vì cặp khóa ngoại rỗng đa hình `student_id` / `teacher_id`) giúp bảo toàn khóa ngoại `NOT NULL`, đơn giản hóa kiểm tra sở hữu dữ liệu theo JWT (`circulation:read-own`) và tránh phụ thuộc đa hình.
4. **Tách 3 vòng đời lưu thông độc lập và cấu hình chính sách động**:
   - `borrow_requests` + `borrow_request_items` quản lý yêu cầu đặt mượn (`PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`).
   - `borrow_transactions` + `borrow_items` quản lý giao dịch mượn trả thực tế (`BORROWED`, `OVERDUE`, `RETURNED`, `LOST`).
   - `book_copies` quản lý trạng thái bản sao vật lý (`AVAILABLE`, `RESERVED`, `BORROWED`, `DAMAGED`, `LOST`).
   - `library_policies` thay thế các hằng số hardcode trong `BorrowingPolicyFactory` và `FineStrategyFactory`, lưu hạn mức theo từng nhóm đối tượng (`PRIMARY_STUDENT`, `SECONDARY_STUDENT`, `TEACHER`) theo đúng `BR-08`.

### 1.2. Quy ước Trường chung, Kiểu dữ liệu và Soft Delete Có Chủ đích

| Quy ước | Chuẩn áp dụng | Lý do kỹ thuật trên PostgreSQL / NeonDB |
| --- | --- | --- |
| **Khóa chính (`id`)** | `UUID` (`@db.Uuid`, mặc định `gen_random_uuid()`) trên toàn bộ 22 bảng | Đồng nhất kiểu khóa ngoại trên toàn hệ thống, sinh ID an toàn trong môi trường Vercel Serverless không trạng thái, tránh lộ số lượng bản ghi qua URL như `Int` tự tăng. |
| **Mã nghiệp vụ (`*_code`)** | Cột riêng có ràng buộc `UNIQUE` (`copy_code`, `student_code`, `teacher_code`, `library_card_number`, `request_code`, `transaction_code`, `roles.code`, `permissions.code`, `academic_years.code`) | Tách khóa kỹ thuật bất biến (`id: UUID`) khỏi mã hiển thị nghiệp vụ (`BC-2026-0001`, `HS2025001`), giúp thay đổi định dạng mã sau này không phá vỡ khóa ngoại. |
| **Thời gian (`Timestamps`)** | `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `updated_at TIMESTAMPTZ NOT NULL` | Lưu UTC chuẩn múi giờ trên NeonDB Singapore; các mốc ngày thuần nghiệp vụ (`start_date`, `end_date`, `date_of_birth`, `borrow_date`, `due_date`, `return_date`) dùng `DATE`. |
| **Soft Delete có chủ đích** | Bổ sung `deleted_at TIMESTAMPTZ NULL` **chỉ** cho 6 bảng danh mục và hồ sơ: `users`, `students`, `teachers`, `school_classes`, `books`, `book_copies` | Giữ nguyên hiển thị tên sách, người mượn, lớp học trên các phiếu mượn cũ khi tài khoản nghỉ học/chuyển công tác hoặc đầu sách ngừng lưu hành. |
| **Dữ liệu bất biến (`BR-10`)** | **Tuyệt đối không** có `deleted_at` và cấm `DELETE` vật lý trên `borrow_requests`, `borrow_request_items`, `borrow_transactions`, `borrow_items`, `audit_logs` | Bảo toàn sổ cái lưu thông và dấu vết kiểm toán; yêu cầu hủy dùng cột `status = 'CANCELLED'` kèm `cancelled_at`; khóa ngoại trỏ từ giao dịch dùng `ON DELETE RESTRICT`. |

### 1.3. Kiểm soát Đồng thời & Toàn vẹn Dữ liệu (`prisma.$transaction`)

Trong môi trường thư viện giờ cao điểm, hai thủ thư (hoặc thủ thư và người đọc) có thể thao tác đồng thời lên cùng một `BookCopy`, dễ gây ra lỗi hai người mượn cùng một cuốn sách (vi phạm `BR-03` và `BR-04`). Hệ thống áp dụng 4 lớp bảo vệ phối hợp giữa Prisma và PostgreSQL:

1. **Duyệt giữ chỗ (`BorrowRequest`: `PENDING` -> `APPROVED`, `BookCopy`: `AVAILABLE` -> `RESERVED`)**:
   - Toàn bộ thao tác chạy trong `prisma.$transaction`.
   - Với mỗi `borrow_request_items` chưa gán bản sao, service dùng khóa hàng bi quan kết hợp bỏ qua hàng đang khóa (`SELECT id FROM book_copies WHERE book_id = $1 AND status = 'AVAILABLE' AND deleted_at IS NULL ORDER BY copy_code ASC LIMIT 1 FOR UPDATE SKIP LOCKED`), sau đó cập nhật `book_copies.status = 'RESERVED'` và gán `assigned_copy_id`. Nhờ `SKIP LOCKED`, hai thủ thư duyệt đồng thời hai yêu cầu cho cùng một đầu sách có nhiều bản sao sẽ tự động lấy hai bản sao khác nhau mà không gây deadlock.
   - Trường hợp chọn đích danh một `book_copy_id`, sử dụng cập nhật điều kiện nguyên tử (`updateMany` với `WHERE id = :copyId AND status = 'AVAILABLE' AND deleted_at IS NULL`) và kiểm tra `count === 1`; nếu `count === 0` thì ném lỗi xung đột (`409 Conflict`) và rollback toàn bộ transaction.
2. **Giao sách tại quầy (`Checkout`: `AVAILABLE` / `RESERVED` -> `BORROWED`)**:
   - Trong `prisma.$transaction`, khóa các bản ghi `book_copies` liên quan bằng `SELECT ... FOR UPDATE`.
   - Kiểm tra `BR-01` (`users.status = 'ACTIVE'`), `BR-02` (thẻ bạn đọc `ACTIVE` và thuộc `academic_years.is_active = true` đối với học sinh), `BR-08` (tổng số item đang `BORROWED`/`OVERDUE` + số sách mượn mới <= `library_policies.max_concurrent_books`), và `BR-03`: bản sao phải ở trạng thái `AVAILABLE` (mượn trực tiếp) hoặc `RESERVED` khớp chính xác `borrow_request_items.assigned_copy_id` của `borrow_request_id` đang giao.
   - Cập nhật `book_copies.status = 'BORROWED'`, tạo `borrow_transactions` + `borrow_items`, và ghi nhận hoàn tất giữ chỗ nếu xuất phát từ `BorrowRequest`.
3. **Chốt chặn vật lý tầng CSDL chống `BR-04` (Partial Unique Index)**:
   - Ngoài khóa ở transaction, PostgreSQL áp đặt chỉ mục duy nhất từng phần trực tiếp trên bảng `borrow_items`:
     ```sql
     CREATE UNIQUE INDEX uq_borrow_items_active_copy
     ON borrow_items (book_copy_id)
     WHERE status IN ('BORROWED', 'OVERDUE');
     ```
   - Chỉ mục này bảo đảm ở cấp độ động cơ lưu trữ rằng một `book_copy_id` không bao giờ có thể tồn tại đồng thời trong hai dòng `borrow_items` chưa trả, ngay cả khi phát sinh lỗi logic ở tầng ứng dụng.
4. **Trả sách và xử lý hỏng/mất (`BR-05`, `BR-07`)**:
   - Trong `prisma.$transaction`, cập nhật `borrow_items` bằng điều kiện `WHERE id = :itemId AND returned_at IS NULL AND status IN ('BORROWED', 'OVERDUE')`. Nếu `count === 0` (đã trả trước đó), giao dịch từ chối ngay (`BR-05`).
   - Đồng bộ ngay trạng thái `book_copies`: trả bình thường chuyển về `AVAILABLE`; trả hỏng chuyển `DAMAGED`; báo mất chuyển `LOST` (`BR-07`). Tính lại trạng thái `borrow_transactions` thành `RETURNED` (hoặc `LOST`) khi không còn item nào đang mở.

---

## 2. Định nghĩa Enum & Sơ đồ Quan hệ Thực thể (Mermaid `erDiagram`)

### 2.1. Tập Enum Chuẩn hóa (PostgreSQL Enums)

| Tên Enum | Giá trị | Bảng sử dụng | Đối chiếu Yêu cầu |
| --- | --- | --- | --- |
| `UserStatus` | `ACTIVE`, `LOCKED`, `INACTIVE` | `users.status` | `FR-01.1`, `BR-01` (tương ứng `AccountStatus` ở tầng Domain) |
| `EducationLevel` | `PRIMARY`, `SECONDARY` | `school_classes.education_level` | `FR-05.1` (Tiểu học 1-5, THCS 6-9; tương ứng `EducationStage`) |
| `ReaderCardStatus` | `ACTIVE`, `LOCKED`, `EXPIRED` | `students.card_status`, `teachers.card_status` | `BR-02` |
| `BookCopyCondition` | `GOOD`, `WORN`, `DAMAGED`, `LOST` | `book_copies.condition`, `borrow_items.return_condition` | `FR-03.1`, `BR-07` (tương ứng `PhysicalCondition`) |
| `BookCopyStatus` | `AVAILABLE`, `RESERVED`, `BORROWED`, `DAMAGED`, `LOST` | `book_copies.status` | `FR-03.3`, Mục 7.1 |
| `BorrowRequestStatus` | `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED` | `borrow_requests.status` | `FR-04.1`, `FR-04.2`, Mục 7.1 |
| `BorrowTransactionStatus` | `BORROWED`, `OVERDUE`, `RETURNED`, `LOST` | `borrow_transactions.status` | `FR-04.3`, `FR-04.6`, Mục 7.1 |
| `RenewalRequestStatus` | `NONE`, `PENDING`, `APPROVED`, `REJECTED` | `borrow_transactions.renewal_request_status` | `FR-04.5`, `UC-12`, quyền `circulation:renew` |
| `BorrowItemStatus` | `BORROWED`, `OVERDUE`, `RETURNED`, `DAMAGED`, `LOST` | `borrow_items.status` | `FR-04.4`, `BR-04`, `BR-05`, `BR-07` |
| `PolicyTargetGroup` | `PRIMARY_STUDENT`, `SECONDARY_STUDENT`, `TEACHER` | `library_policies.target_group` | `BR-08` (tương ứng `BorrowerPolicyGroup`) |
| `NotificationType` | `INFO`, `SUCCESS`, `WARNING`, `ERROR` | `notifications.type` | Mức độ hiển thị thông báo (kết hợp `event_type` cho `FR-06.1`) |

### 2.2. Sơ đồ ERD Mục tiêu (22 Bảng - 6 Nhóm)

```mermaid
erDiagram
    users ||--o{ user_roles : "has"
    users |o--o{ user_roles : "assigns"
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
    users |o--o{ borrow_requests : "reviews"
    borrow_requests ||--|{ borrow_request_items : "contains"
    books ||--o{ borrow_request_items : "requested_in"
    book_copies |o--o{ borrow_request_items : "reserved_for"

    users ||--o{ borrow_transactions : "borrows"
    users ||--o{ borrow_transactions : "checks_out"
    borrow_requests |o--o| borrow_transactions : "fulfills"
    library_policies ||--o{ borrow_transactions : "governs"
    borrow_transactions ||--|{ borrow_items : "includes"
    book_copies ||--o{ borrow_items : "circulates_in"
    users |o--o{ borrow_items : "receives_return"

    users |o--o{ library_policies : "updates"
    users ||--o{ notifications : "receives"
    users |o--o{ audit_logs : "performs"

    users {
        uuid id PK
        varchar username UK
        varchar email UK
        varchar password_hash
        varchar full_name
        text avatar_url
        enum status "ACTIVE | LOCKED | INACTIVE"
        smallint failed_login_attempts
        timestamptz locked_until
        timestamptz last_login_at
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    roles {
        uuid id PK
        varchar code UK "ADMIN | LIBRARIAN | TEACHER | STUDENT"
        varchar name
        text description
        boolean is_system
        timestamptz created_at
        timestamptz updated_at
    }

    permissions {
        uuid id PK
        varchar code UK
        varchar module
        text description
        timestamptz created_at
        timestamptz updated_at
    }

    user_roles {
        uuid id PK
        uuid user_id FK "UK(user_id, role_id)"
        uuid role_id FK "UK(user_id, role_id)"
        uuid assigned_by FK
        timestamptz created_at
    }

    role_permissions {
        uuid id PK
        uuid role_id FK "UK(role_id, permission_id)"
        uuid permission_id FK "UK(role_id, permission_id)"
        timestamptz created_at
    }

    academic_years {
        uuid id PK
        varchar code UK "2025-2026"
        varchar name
        date start_date
        date end_date
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    school_classes {
        uuid id PK
        uuid academic_year_id FK "UK(academic_year_id, name)"
        uuid homeroom_teacher_id FK
        varchar name "UK(academic_year_id, name)"
        smallint grade_level "1..9"
        enum education_level "PRIMARY | SECONDARY"
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    students {
        uuid id PK
        uuid user_id FK "UK"
        uuid school_class_id FK
        varchar student_code UK
        varchar library_card_number UK
        enum card_status "ACTIVE | LOCKED | EXPIRED"
        date date_of_birth
        varchar gender
        varchar guardian_name
        varchar guardian_phone
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    teachers {
        uuid id PK
        uuid user_id FK "UK"
        varchar teacher_code UK
        varchar library_card_number UK
        varchar department
        varchar phone
        enum card_status "ACTIVE | LOCKED | EXPIRED"
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    authors {
        uuid id PK
        varchar name
        text biography
        varchar nationality
        timestamptz created_at
        timestamptz updated_at
    }

    publishers {
        uuid id PK
        varchar name UK
        text address
        varchar phone
        varchar email
        timestamptz created_at
        timestamptz updated_at
    }

    categories {
        uuid id PK
        varchar code UK
        varchar name UK
        uuid parent_id FK
        text description
        timestamptz created_at
        timestamptz updated_at
    }

    books {
        uuid id PK
        varchar isbn UK
        varchar title
        varchar subtitle
        uuid category_id FK
        uuid publisher_id FK
        smallint publish_year
        varchar language
        int page_count
        smallint recommended_grade_min "1..9"
        smallint recommended_grade_max "1..9"
        text cover_url
        text description
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    book_authors {
        uuid id PK
        uuid book_id FK "UK(book_id, author_id)"
        uuid author_id FK "UK(book_id, author_id)"
        smallint author_order
        timestamptz created_at
    }

    book_copies {
        uuid id PK
        uuid book_id FK
        varchar copy_code UK
        varchar shelf_location
        enum condition "GOOD | WORN | DAMAGED | LOST"
        enum status "AVAILABLE | RESERVED | BORROWED | DAMAGED | LOST"
        date acquired_at
        varchar acquisition_source
        numeric unit_price
        text notes
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    borrow_requests {
        uuid id PK
        varchar request_code UK
        uuid requester_user_id FK
        uuid reviewed_by_user_id FK
        enum status "PENDING | APPROVED | REJECTED | CANCELLED"
        timestamptz requested_at
        timestamptz reviewed_at
        timestamptz hold_expires_at
        timestamptz cancelled_at
        text rejection_reason
        text notes
        timestamptz created_at
        timestamptz updated_at
    }

    borrow_request_items {
        uuid id PK
        uuid borrow_request_id FK "UK(borrow_request_id, book_id)"
        uuid book_id FK "UK(borrow_request_id, book_id)"
        smallint quantity "default 1"
        uuid assigned_copy_id FK
        timestamptz created_at
        timestamptz updated_at
    }

    borrow_transactions {
        uuid id PK
        varchar transaction_code UK
        uuid borrower_user_id FK
        uuid librarian_user_id FK
        uuid borrow_request_id FK "UK"
        uuid policy_id FK
        date borrow_date
        date due_date
        date return_date
        smallint renew_count
        enum renewal_request_status "NONE | PENDING | APPROVED | REJECTED"
        timestamptz renewal_requested_at
        enum status "BORROWED | OVERDUE | RETURNED | LOST"
        text notes
        timestamptz created_at
        timestamptz updated_at
    }

    borrow_items {
        uuid id PK
        uuid borrow_transaction_id FK "UK(borrow_transaction_id, book_copy_id)"
        uuid book_copy_id FK "UK(borrow_transaction_id, book_copy_id)"
        enum status "BORROWED | OVERDUE | RETURNED | DAMAGED | LOST"
        timestamptz returned_at
        uuid returned_to_user_id FK
        enum return_condition "GOOD | WORN | DAMAGED | LOST"
        text violation_note
        numeric compensation_amount
        timestamptz created_at
        timestamptz updated_at
    }

    library_policies {
        uuid id PK
        enum target_group UK "PRIMARY_STUDENT | SECONDARY_STUDENT | TEACHER"
        smallint max_concurrent_books
        smallint default_loan_days
        smallint max_renewals
        smallint renewal_days
        smallint reservation_hold_days
        boolean allow_overdue_renewal
        numeric damage_compensation_rate
        boolean is_active
        uuid updated_by FK
        timestamptz created_at
        timestamptz updated_at
    }

    notifications {
        uuid id PK
        uuid user_id FK
        enum type "INFO | SUCCESS | WARNING | ERROR"
        varchar event_type "BORROW_APPROVED | DUE_SOON | OVERDUE | ..."
        varchar title
        text message
        varchar reference_type
        uuid reference_id
        boolean is_read
        timestamptz read_at
        timestamptz created_at
    }

    audit_logs {
        uuid id PK
        uuid actor_user_id FK
        varchar actor_email
        varchar action
        varchar entity_type
        uuid entity_id
        jsonb old_values
        jsonb new_values
        varchar ip_address
        timestamptz created_at
    }
```

---

## 3. Đặc tả Chi tiết Từng Nhóm Bảng

### 3.1. Nhóm 1: Identity & RBAC (`users`, `roles`, `permissions`, `user_roles`, `role_permissions`)

| Bảng | Cột chính & Kiểu dữ liệu | PK / UK | FK & Hành vi `ON DELETE` | Ghi chú Nghiệp vụ & Ràng buộc |
| --- | --- | --- | --- | --- |
| `users` | `id UUID`, `username VARCHAR(50)`, `email VARCHAR(150)`, `password_hash VARCHAR(255)`, `full_name VARCHAR(120)`, `avatar_url TEXT`, `status UserStatus`, `failed_login_attempts SMALLINT`, `locked_until TIMESTAMPTZ`, `last_login_at TIMESTAMPTZ`, `created_at`, `updated_at`, `deleted_at` | PK: `id`; UK: `username`, `email` | Không | Chỉ tài khoản `status = 'ACTIVE'` và `deleted_at IS NULL` mới được cấp JWT hoặc mượn sách (`BR-01`). Bị khóa tạm khi sai mật khẩu 5 lần (`failed_login_attempts`, `locked_until`). |
| `roles` | `id UUID`, `code VARCHAR(50)`, `name VARCHAR(100)`, `description TEXT`, `is_system BOOLEAN`, `created_at`, `updated_at` | PK: `id`; UK: `code` | Không | Chứa 4 vai trò cốt lõi `ADMIN`, `LIBRARIAN`, `TEACHER`, `STUDENT`. Các bản ghi `is_system = true` bị chặn xóa ở tầng service. |
| `permissions` | `id UUID`, `code VARCHAR(80)`, `module VARCHAR(50)`, `description TEXT`, `created_at`, `updated_at` | PK: `id`; UK: `code` | Không | Lưu 17 mã quyền chuẩn từ Ma trận quyền Mục 2.2 (từ `auth:profile` đến `audit:read`). |
| `user_roles` | `id UUID`, `user_id UUID`, `role_id UUID`, `assigned_by UUID NULL`, `created_at` | PK: `id`; UK: `(user_id, role_id)` | `user_id -> users(id) ON DELETE CASCADE`; `role_id -> roles(id) ON DELETE RESTRICT`; `assigned_by -> users(id) ON DELETE SET NULL` | Ngăn xóa `Role` nếu còn tài khoản gắn kết (`RESTRICT`). Không cho phép xóa hoặc hạ quyền tài khoản `ADMIN` cuối cùng. |
| `role_permissions` | `id UUID`, `role_id UUID`, `permission_id UUID`, `created_at` | PK: `id`; UK: `(role_id, permission_id)` | `role_id -> roles(id) ON DELETE CASCADE`; `permission_id -> permissions(id) ON DELETE CASCADE` | Cho phép Quản trị viên (`user:manage`) cấu hình ma trận quyền theo vai trò mà không cần triển khai lại backend (`BR-09`). |

### 3.2. Nhóm 2: Academic & Profiles (`academic_years`, `school_classes`, `students`, `teachers`)

| Bảng | Cột chính & Kiểu dữ liệu | PK / UK | FK & Hành vi `ON DELETE` | Ghi chú Nghiệp vụ & Ràng buộc |
| --- | --- | --- | --- | --- |
| `academic_years` | `id UUID`, `code VARCHAR(20)`, `name VARCHAR(100)`, `start_date DATE`, `end_date DATE`, `is_active BOOLEAN`, `created_at`, `updated_at` | PK: `id`; UK: `code`; Partial UK: `(is_active) WHERE is_active = true` | Không | Ràng buộc `CHECK (end_date > start_date)`. Tại một thời điểm chỉ có tối đa một năm học hoạt động (`is_active = true`) để xác thực `BR-02`. |
| `school_classes` | `id UUID`, `academic_year_id UUID`, `homeroom_teacher_id UUID NULL`, `name VARCHAR(30)`, `grade_level SMALLINT`, `education_level EducationLevel`, `created_at`, `updated_at`, `deleted_at` | PK: `id`; UK: `(academic_year_id, name)` | `academic_year_id -> academic_years(id) ON DELETE RESTRICT`; `homeroom_teacher_id -> teachers(id) ON DELETE SET NULL` | Ràng buộc `CHECK (grade_level BETWEEN 1 AND 9)`. Khối 1-5 bắt buộc `education_level = 'PRIMARY'`; khối 6-9 bắt buộc `'SECONDARY'`. |
| `students` | `id UUID`, `user_id UUID`, `school_class_id UUID`, `student_code VARCHAR(30)`, `library_card_number VARCHAR(30)`, `card_status ReaderCardStatus`, `date_of_birth DATE`, `gender VARCHAR(20)`, `guardian_name VARCHAR(120)`, `guardian_phone VARCHAR(20)`, `created_at`, `updated_at`, `deleted_at` | PK: `id`; UK: `user_id`, `student_code`, `library_card_number` | `user_id -> users(id) ON DELETE RESTRICT`; `school_class_id -> school_classes(id) ON DELETE RESTRICT` | Để mượn sách (`BR-02`): `card_status = 'ACTIVE'`, `deleted_at IS NULL`, `school_class.deleted_at IS NULL` và `academic_year.is_active = true`. |
| `teachers` | `id UUID`, `user_id UUID`, `teacher_code VARCHAR(30)`, `library_card_number VARCHAR(30)`, `department VARCHAR(100)`, `phone VARCHAR(20)`, `card_status ReaderCardStatus`, `created_at`, `updated_at`, `deleted_at` | PK: `id`; UK: `user_id`, `teacher_code`, `library_card_number` | `user_id -> users(id) ON DELETE RESTRICT` | Tách biệt hồ sơ giáo viên khỏi học sinh. `card_status = 'ACTIVE'` và `users.status = 'ACTIVE'` mới được phép gửi yêu cầu và nhận sách (`BR-01`, `BR-02`). |

### 3.3. Nhóm 3: Catalog & Inventory (`books`, `authors`, `publishers`, `categories`, `book_authors`, `book_copies`)

| Bảng | Cột chính & Kiểu dữ liệu | PK / UK | FK & Hành vi `ON DELETE` | Ghi chú Nghiệp vụ & Ràng buộc |
| --- | --- | --- | --- | --- |
| `authors` | `id UUID`, `name VARCHAR(150)`, `biography TEXT`, `nationality VARCHAR(80)`, `created_at`, `updated_at` | PK: `id` | Không | Lưu thông tin tác giả chuẩn hóa; không chặn trùng tên tuyệt đối vì có thể tồn tại hai tác giả trùng tên khác tiểu sử. |
| `publishers` | `id UUID`, `name VARCHAR(150)`, `address TEXT`, `phone VARCHAR(20)`, `email VARCHAR(150)`, `created_at`, `updated_at` | PK: `id`; UK: `name` | Không | Danh mục nhà xuất bản chuẩn hóa (NXB Giáo dục, NXB Kim Đồng, NXB Trẻ...). |
| `categories` | `id UUID`, `code VARCHAR(40)`, `name VARCHAR(100)`, `parent_id UUID NULL`, `description TEXT`, `created_at`, `updated_at` | PK: `id`; UK: `code`, `name` | `parent_id -> categories(id) ON DELETE SET NULL` | Hỗ trợ phân cấp thể loại 2 tầng hoặc cây thể loại (ví dụ: `Sách tham khảo -> Toán THCS`). |
| `books` | `id UUID`, `isbn VARCHAR(20) NULL`, `title VARCHAR(255)`, `subtitle VARCHAR(255)`, `category_id UUID`, `publisher_id UUID NULL`, `publish_year SMALLINT`, `language VARCHAR(40)`, `page_count INT`, `recommended_grade_min SMALLINT`, `recommended_grade_max SMALLINT`, `cover_url TEXT`, `description TEXT`, `created_at`, `updated_at`, `deleted_at` | PK: `id`; UK: `isbn` (PostgreSQL cho phép nhiều giá trị `NULL`; kết hợp soft delete dùng Partial UK `WHERE isbn IS NOT NULL AND deleted_at IS NULL`) | `category_id -> categories(id) ON DELETE RESTRICT`; `publisher_id -> publishers(id) ON DELETE SET NULL` | Ràng buộc `CHECK` đảm bảo `recommended_grade_min` và `recommended_grade_max` nằm trong `1..9` và `min <= max`. Hỗ trợ lọc theo độ tuổi/khối lớp (`FR-02.2`). |
| `book_authors` | `id UUID`, `book_id UUID`, `author_id UUID`, `author_order SMALLINT`, `created_at` | PK: `id`; UK: `(book_id, author_id)` | `book_id -> books(id) ON DELETE CASCADE`; `author_id -> authors(id) ON DELETE RESTRICT` | Chặn xóa `Author` nếu tác giả vẫn còn liên kết tới bất kỳ đầu sách nào (`RESTRICT`). |
| `book_copies` | `id UUID`, `book_id UUID`, `copy_code VARCHAR(40)`, `shelf_location VARCHAR(60)`, `condition BookCopyCondition`, `status BookCopyStatus`, `acquired_at DATE`, `acquisition_source VARCHAR(150)`, `unit_price NUMERIC(12,2)`, `notes TEXT`, `created_at`, `updated_at`, `deleted_at` | PK: `id`; UK: `copy_code` | `book_id -> books(id) ON DELETE RESTRICT` | Theo dõi 5 trạng thái độc lập (`AVAILABLE`, `RESERVED`, `BORROWED`, `DAMAGED`, `LOST`) và 4 tình trạng vật lý (`GOOD`, `WORN`, `DAMAGED`, `LOST`). `unit_price` hỗ trợ tính bồi thường khi mất/hỏng (`FR-04.6`). |

### 3.4. Nhóm 4: Circulation (`borrow_requests`, `borrow_request_items`, `borrow_transactions`, `borrow_items`)

| Bảng | Cột chính & Kiểu dữ liệu | PK / UK | FK & Hành vi `ON DELETE` | Ghi chú Nghiệp vụ & Ràng buộc |
| --- | --- | --- | --- | --- |
| `borrow_requests` | `id UUID`, `request_code VARCHAR(40)`, `requester_user_id UUID`, `reviewed_by_user_id UUID NULL`, `status BorrowRequestStatus`, `requested_at TIMESTAMPTZ`, `reviewed_at TIMESTAMPTZ`, `hold_expires_at TIMESTAMPTZ`, `cancelled_at TIMESTAMPTZ`, `rejection_reason TEXT`, `notes TEXT`, `created_at`, `updated_at` | PK: `id`; UK: `request_code` | `requester_user_id -> users(id) ON DELETE RESTRICT`; `reviewed_by_user_id -> users(id) ON DELETE SET NULL` | Chỉ bạn đọc hủy được khi `status = 'PENDING'` (`FR-04.1`). Khi `APPROVED`, tính `hold_expires_at = reviewed_at + reservation_hold_days` (`BR-08`). Bắt buộc nhập `rejection_reason` khi `REJECTED`. Bất biến, không xóa (`BR-10`). |
| `borrow_request_items` | `id UUID`, `borrow_request_id UUID`, `book_id UUID`, `quantity SMALLINT`, `assigned_copy_id UUID NULL`, `created_at`, `updated_at` | PK: `id`; UK: `(borrow_request_id, book_id)` | `borrow_request_id -> borrow_requests(id) ON DELETE RESTRICT`; `book_id -> books(id) ON DELETE RESTRICT`; `assigned_copy_id -> book_copies(id) ON DELETE RESTRICT` | `quantity` mặc định `1` (`CHECK (quantity >= 1)`). `assigned_copy_id` là `NULL` khi mới gửi (`PENDING`) và được gán bản sao cụ thể ở trạng thái `RESERVED` khi thủ thư duyệt (`FR-04.2`, `BR-03`). |
| `borrow_transactions` | `id UUID`, `transaction_code VARCHAR(40)`, `borrower_user_id UUID`, `librarian_user_id UUID`, `borrow_request_id UUID NULL`, `policy_id UUID`, `borrow_date DATE`, `due_date DATE`, `return_date DATE NULL`, `renew_count SMALLINT`, `renewal_request_status RenewalRequestStatus`, `renewal_requested_at TIMESTAMPTZ NULL`, `status BorrowTransactionStatus`, `notes TEXT`, `created_at`, `updated_at` | PK: `id`; UK: `transaction_code`, `borrow_request_id` | `borrower_user_id -> users(id) ON DELETE RESTRICT`; `librarian_user_id -> users(id) ON DELETE RESTRICT`; `borrow_request_id -> borrow_requests(id) ON DELETE RESTRICT`; `policy_id -> library_policies(id) ON DELETE RESTRICT` | `borrow_request_id` cho phép `NULL` để hỗ trợ mượn trực tiếp tại quầy (`UC-10`), hoặc gắn `1-0..1` với yêu cầu đã duyệt (`BR-03`). `renewal_request_status` hỗ trợ HS/GV gửi đề nghị gia hạn và Thủ thư duyệt (`UC-12`, `BR-06`). Bất biến, không xóa (`BR-10`). |
| `borrow_items` | `id UUID`, `borrow_transaction_id UUID`, `book_copy_id UUID`, `status BorrowItemStatus`, `returned_at TIMESTAMPTZ NULL`, `returned_to_user_id UUID NULL`, `return_condition BookCopyCondition NULL`, `violation_note TEXT`, `compensation_amount NUMERIC(12,2)`, `created_at`, `updated_at` | PK: `id`; UK: `(borrow_transaction_id, book_copy_id)`; Partial UK: `(book_copy_id) WHERE status IN ('BORROWED', 'OVERDUE')` | `borrow_transaction_id -> borrow_transactions(id) ON DELETE RESTRICT`; `book_copy_id -> book_copies(id) ON DELETE RESTRICT`; `returned_to_user_id -> users(id) ON DELETE SET NULL` | Hỗ trợ trả lẻ từng cuốn (`FR-04.4`). Partial UK bảo vệ cứng `BR-04`. Kiểm tra `returned_at IS NULL` chống trả trùng (`BR-05`). Ghi nhận `violation_note` và `compensation_amount` khi hỏng/mất (`BR-07`). |

### 3.5. Nhóm 5: Library Policies (`library_policies`)

| Bảng | Cột chính & Kiểu dữ liệu | PK / UK | FK & Hành vi `ON DELETE` | Ghi chú Nghiệp vụ & Ràng buộc |
| --- | --- | --- | --- | --- |
| `library_policies` | `id UUID`, `target_group PolicyTargetGroup`, `max_concurrent_books SMALLINT`, `default_loan_days SMALLINT`, `max_renewals SMALLINT`, `renewal_days SMALLINT`, `reservation_hold_days SMALLINT`, `allow_overdue_renewal BOOLEAN`, `damage_compensation_rate NUMERIC(5,2)`, `is_active BOOLEAN`, `updated_by UUID NULL`, `created_at`, `updated_at` | PK: `id`; UK: `target_group` | `updated_by -> users(id) ON DELETE SET NULL` | Cấu hình động thay cho hardcode (`BR-08`). Giá trị khởi tạo khuyến nghị: `PRIMARY_STUDENT` (2 cuốn, 7 ngày, gia hạn 1 lần/7 ngày, giữ chỗ 2 ngày), `SECONDARY_STUDENT` (4 cuốn, 14 ngày, gia hạn 2 lần/7 ngày, giữ chỗ 3 ngày), `TEACHER` (8 cuốn, 30 ngày, gia hạn 2 lần/14 ngày, giữ chỗ 5 ngày). |

### 3.6. Nhóm 6: Notification & Audit (`notifications`, `audit_logs`)

| Bảng | Cột chính & Kiểu dữ liệu | PK / UK | FK & Hành vi `ON DELETE` | Ghi chú Nghiệp vụ & Ràng buộc |
| --- | --- | --- | --- | --- |
| `notifications` | `id UUID`, `user_id UUID`, `type NotificationType`, `event_type VARCHAR(50)`, `title VARCHAR(200)`, `message TEXT`, `reference_type VARCHAR(50)`, `reference_id UUID NULL`, `is_read BOOLEAN`, `read_at TIMESTAMPTZ NULL`, `created_at` | PK: `id` | `user_id -> users(id) ON DELETE CASCADE` | Gắn chặt `user_id` để bảo đảm mỗi người dùng chỉ đọc và đánh dấu đã đọc thông báo của chính mình (`FR-06.2`, `notification:read-own`). `type` dùng cho mức độ hiển thị UI (`INFO`, `SUCCESS`, `WARNING`, `ERROR`); `event_type` phân loại sự kiện nghiệp vụ (`BORROW_APPROVED`, `BORROW_REJECTED`, `CHECKOUT_CONFIRMED`, `DUE_SOON`, `OVERDUE`, `RETURN_CONFIRMED`, `RENEWAL_RESULT`, `SYSTEM`). |
| `audit_logs` | `id UUID`, `actor_user_id UUID NULL`, `actor_email VARCHAR(150)`, `action VARCHAR(80)`, `entity_type VARCHAR(60)`, `entity_id UUID NULL`, `old_values JSONB`, `new_values JSONB`, `ip_address VARCHAR(45)`, `created_at` | PK: `id` | `actor_user_id -> users(id) ON DELETE SET NULL` | Bảng append-only bất biến (`BR-10`), không có `updated_at` và `deleted_at`. Snapshot `actor_email` + `old_values`/`new_values` dạng `JSONB` cho phép truy vết chi tiết thao tác nhạy cảm (`UC-02`, `UC-04`, `UC-09`, `UC-10`, `UC-11`). |

### 3.7. Tổng hợp Ràng buộc Duy nhất & Chỉ mục Chiến lược (NeonDB Singapore)

#### Bảng tổng hợp Unique Constraints cốt lõi

| Bảng | Cột / Tổ hợp cột | Tên ràng buộc đề xuất | Mục đích |
| --- | --- | --- | --- |
| `users` | `email` | `uq_users_email` | Định danh đăng nhập duy nhất và gửi thông báo |
| `users` | `username` | `uq_users_username` | Tên đăng nhập duy nhất cho 4 nhóm tài khoản |
| `roles` | `code` | `uq_roles_code` | Mã vai trò chuẩn (`ADMIN`, `LIBRARIAN`, `TEACHER`, `STUDENT`) |
| `permissions` | `code` | `uq_permissions_code` | Mã quyền chuẩn (`catalog:manage`, `circulation:checkout`...) |
| `academic_years` | `code` | `uq_academic_years_code` | Mã năm học duy nhất (`2025-2026`) |
| `school_classes` | `(academic_year_id, name)` | `uq_school_classes_year_name` | Không trùng tên lớp trong cùng một năm học |
| `students` | `student_code` | `uq_students_student_code` | Mã học sinh toàn trường duy nhất |
| `students` | `library_card_number` | `uq_students_library_card` | Số thẻ thư viện học sinh duy nhất |
| `teachers` | `teacher_code` | `uq_teachers_teacher_code` | Mã giáo viên duy nhất |
| `teachers` | `library_card_number` | `uq_teachers_library_card` | Số thẻ thư viện giáo viên duy nhất |
| `books` | `isbn` | `uq_books_isbn` | Mã ISBN đầu sách duy nhất (cho phép `NULL` với sách nội bộ/thiếu nhi không có ISBN) |
| `book_copies` | `copy_code` | `uq_book_copies_copy_code` | Mã định danh/mã vạch duy nhất trên từng bản sao vật lý |
| `library_policies` | `target_group` | `uq_library_policies_target_group` | Mỗi nhóm đối tượng (`PRIMARY_STUDENT`, `SECONDARY_STUDENT`, `TEACHER`) có đúng 1 cấu hình hiệu lực |
| `borrow_items` | `(book_copy_id) WHERE status IN ('BORROWED', 'OVERDUE')` | `uq_borrow_items_active_copy` | Partial Unique Index bảo vệ `BR-04` ở tầng CSDL |

#### Bảng Chỉ mục Chiến lược (Strategic Indexes)

| Bảng | Định nghĩa Index | Truy vấn mục tiêu được tối ưu trên NeonDB |
| --- | --- | --- |
| `books` | `idx_books_category_active (category_id) WHERE deleted_at IS NULL` | Lọc danh mục đầu sách theo thể loại trên cổng tra cứu (`FR-02.2`) |
| `books` | `idx_books_title_trgm GIN (title gin_trgm_ops)` | Tìm kiếm gần đúng `ILIKE '%tu_khoa%'` theo nhan đề tiếng Việt khi danh mục tăng trưởng |
| `books` | `idx_books_grade_range (recommended_grade_min, recommended_grade_max)` | Gợi ý/lọc đầu sách phù hợp cấp Tiểu học (1-5) hoặc THCS (6-9) |
| `book_copies` | `idx_book_copies_book_status (book_id, status) WHERE deleted_at IS NULL` | Đếm số bản sao `AVAILABLE` theo từng đầu sách và khóa nhanh bản sao khả dụng khi duyệt mượn (`FR-03.2`) |
| `borrow_requests` | `idx_borrow_requests_status_expires (status, hold_expires_at)` | Lọc hàng chờ `PENDING` cho thủ thư và quét các phiếu `APPROVED` quá hạn giữ chỗ |
| `borrow_requests` | `idx_borrow_requests_requester (requester_user_id, status)` | Bạn đọc xem yêu cầu mượn của bản thân (`FR-04.1`) |
| `borrow_transactions` | `idx_borrow_tx_status_due (status, due_date)` | Tác vụ quét giao dịch quá hạn (`BORROWED` -> `OVERDUE`), gửi nhắc hạn và báo cáo quá hạn (`UC-13`, `FR-07.2`) |
| `borrow_transactions` | `idx_borrow_tx_borrower_status (borrower_user_id, status)` | Kiểm tra nhanh số lượng đang mượn theo hạn mức (`BR-08`) và lịch sử mượn cá nhân (`circulation:read-own`) |
| `borrow_items` | `idx_borrow_items_tx_open (borrow_transaction_id) WHERE returned_at IS NULL` | Xác định nhanh các cuốn chưa trả trong một giao dịch khi trả lẻ (`FR-04.4`) |
| `notifications` | `idx_notifications_user_unread (user_id, is_read, created_at DESC)` | Đếm badge thông báo chưa đọc và phân trang hộp thư người dùng (`FR-06.2`) |
| `audit_logs` | `idx_audit_logs_created_at (created_at DESC)`, `idx_audit_logs_entity (entity_type, entity_id)`, `idx_audit_logs_action_time (action, created_at DESC)` | Tra cứu nhật ký hệ thống theo thời gian, đối tượng tác động hoặc loại hành động (`audit:read`) |

---

## 4. Phân tích Chuyển đổi từ Schema Hiện tại (10 bảng sang 22 bảng Trường học)

### 4.1. Bảng Ánh xạ Chuyển đổi (`Current Table -> Target Table(s)`)

| # | Bảng Hiện tại (10 bảng) | Bảng Mục tiêu (22 bảng) | Quy tắc Chuyển đổi Dữ liệu & Trạng thái |
| :-: | --- | --- | --- |
| 1 | `users` (`id: Int`, `role: ADMIN \| LIBRARIAN`) | `users`, `user_roles` | Sinh `id: UUID` mới (giữ bảng tạm ánh xạ `legacy_user_id -> new_user_uuid`). Tạo `username` từ phần tiền tố email (xử lý trùng). Gán `user_roles` trỏ tới `roles.code` tương ứng (`ADMIN` hoặc `LIBRARIAN`). |
| 2 | `suppliers` (`id: SUP-*`, `name`, `contact`, `phone`, `email`, `bookCount`, `status`) | `book_copies.acquisition_source` *(hoặc giữ bảng `suppliers` mở rộng)* | Xem phân tích chi tiết hai phương án tại Mục 4.2. Mặc định gộp tên nhà cung cấp vào `book_copies.acquisition_source` để giữ lược đồ trường học tinh gọn. |
| 3 | `books` (`code: BK-*`, `title`, `author`, `category`, `isbn`, `publishYear`, `status`, `supplierId`) | `books`, `authors`, `book_authors`, `categories`, `publishers`, `book_copies` | Nhóm các bản ghi cùng `isbn` (hoặc cùng `title + publish_year`) thành 1 dòng `books`. Tách chuỗi `author` qua dấu phẩy thành `authors` + `book_authors`. Chuẩn hóa `category` thành `categories`. Mỗi dòng `books` cũ tạo 1 `book_copies` giữ `copy_code = legacy.code` (`BK-*`), ánh xạ `BookStatus`: `AVAILABLE -> AVAILABLE`, `BORROWED -> BORROWED`, `MAINTENANCE -> DAMAGED` (`condition = WORN/DAMAGED`). |
| 4 | `readers` (`id: RD-*`, `card`, `type: STUDENT \| LECTURER \| PUBLIC`, `status: ACTIVE \| LOCKED`) | `users`, `user_roles`, `students`, `teachers`, `academic_years`, `school_classes` | Loại bỏ hoặc khóa tài khoản nhóm `PUBLIC` (không thuộc phạm vi nội bộ trường học). Mỗi `Reader` (`STUDENT`/`LECTURER`) tạo 1 tài khoản `users` (trạng thái theo `ReaderStatus`, mật khẩu tạm buộc đổi khi đăng nhập lần đầu) + `user_roles`. `STUDENT` tạo `students` (`library_card_number = card`, gán vào `school_classes` mặc định của năm học hiện hành để chuẩn hóa thủ công lớp sau); `LECTURER` tạo `teachers` (`library_card_number = card`). |
| 5 | `loans` (`id: LN-*`, `readerId`, `createdById`, `loanDate`, `dueDate`, `returnDate`, `renewCount`, `status`) | `borrow_transactions` | Ánh xạ `transaction_code = legacy.id`, `borrower_user_id` từ `Reader -> User`, `librarian_user_id` từ `createdById -> User`, gắn `policy_id` theo nhóm đối tượng (`PRIMARY_STUDENT` / `SECONDARY_STUDENT` / `TEACHER`). Trạng thái `BORROWED`, `OVERDUE`, `RETURNED` giữ nguyên 1-1. |
| 6 | `loan_items` (`id: Int`, `loanId`, `bookCode`, `returnedAt`) | `borrow_items` | Ánh xạ `borrow_transaction_id` từ `loans`, `book_copy_id` qua `copy_code = legacy.book_code`. Nếu `returned_at IS NOT NULL` đặt `status = 'RETURNED'` và `return_condition = 'GOOD'`; ngược lại đặt `'BORROWED'` (hoặc `'OVERDUE'` nếu `loan.status = 'OVERDUE'`). |
| 7 | `fines` (`id: FN-*`, `loanId`, `readerId`, `amount`, `reason`, `status: UNPAID \| PAID`) | `borrow_items` (`violation_note`, `compensation_amount`), `library_policies` | Thư viện Tiểu học & THCS không thu tiền phạt quá hạn theo ngày như đại học (`FR-04.6`, `BR-07`). Khi di trú lịch sử, thông tin phạt gắn với `loanId` cũ được tổng hợp vào `borrow_items.violation_note` và `compensation_amount` (hoặc lưu bảng đối soát lưu trữ nếu trường cần giữ sổ quỹ cũ). |
| 8 | `reservations` (`id: RS-*`, `bookCode`, `readerId`, `status: PENDING \| NOTIFIED \| FULFILLED \| CANCELLED`) | `borrow_requests`, `borrow_request_items` | Mỗi `Reservation` tạo 1 `borrow_requests` (`request_code = legacy.id`) và 1 `borrow_request_items` trỏ tới đầu sách tương ứng của `bookCode`. Ánh xạ trạng thái: `PENDING -> PENDING`, `NOTIFIED -> APPROVED` (gán `assigned_copy_id` nếu bản sao đang trống), `FULFILLED -> APPROVED` (liên kết `borrow_transactions.borrow_request_id` nếu đối soát được), `CANCELLED -> CANCELLED`. |
| 9 | `notifications` (`id: NT-*`, `title`, `message`, `type`, `isRead`) | `notifications` | Schema cũ chưa có `user_id` nên khi di trú cần gắn `user_id` về tài khoản `ADMIN`/`LIBRARIAN` vận hành mặc định (vì trước đây chỉ nhân sự mới xem thông báo nội bộ); các thông báo mới phát sinh sau chuyển đổi sẽ gắn chính xác `user_id` của từng bạn đọc/nhân sự. Giữ `NotificationType` (`INFO`, `SUCCESS`, `WARNING`, `ERROR`) và bổ sung `event_type` (`SYSTEM` hoặc `DUE_SOON` nếu khớp nội dung nhắc hạn). |
| 10 | `audit_logs` (`id: AL-*`, `action`, `details`, `actorName`, `actorEmail`, `userId`) | `audit_logs` | Giữ nguyên dòng sự kiện lịch sử (`BR-10`), ánh xạ `actor_user_id` từ `userId`, giữ `actor_email`, chuyển `details` vào `new_values: { "legacy_details": "..." }` với `entity_type = 'LEGACY_MIGRATION'`. |

### 4.2. Giải thích Các Bảng Bổ sung & Quyết định Thiết kế Chuyển đổi

1. **Thay thế Strategy hardcode bằng `library_policies` (`BR-08`)**:
   - Hiện trạng trong `backend/src/core/strategies/borrowing-policy.strategy.ts` và `fine-calculation.strategy.ts` đang gắn cứng hạn mức (`STUDENT`: 5 cuốn / 14 ngày; `LECTURER`: 10 cuốn / 30 ngày; `PUBLIC`: 3 cuốn / 7 ngày; `damageFeePerBook = 50000`).
   - Khi chuyển sang trường Tiểu học & THCS, nhu cầu mượn của học sinh Tiểu học (Khối 1-5) khác rõ rệt so với học sinh THCS (Khối 6-9) và Giáo viên. Bảng `library_policies` cho phép `BorrowingPolicyFactory` đọc cấu hình động từ NeonDB (kèm cache ngắn hạn trong request hoặc TTL thấp), giúp Quản trị viên điều chỉnh hạn mức đầu năm học qua UI mà không phải sửa code hay redeploy Vercel.
2. **Xử lý `Supplier` (Đã chốt theo ADR-0004)**:
   - Theo thống nhất nghiệp vụ, hệ thống không duy trì module quản lý nhà cung cấp độc lập. Nguồn nhập sách được gộp vào hai cột `acquisition_source` và `acquired_at` ngay trên `book_copies`, giúp giảm dư thừa trong trường Tiểu học & THCS (thường tiếp nhận sách từ phòng GD&ĐT, ngân sách trường hoặc tài trợ).
   - Khi chạy script backfill `migrate-legacy-to-school-lms.ts` từ lược đồ cũ 10 bảng, dữ liệu `suppliers.name` gắn với sách cũ được sao chép sang `book_copies.acquisition_source` để bảo toàn lịch sử nguồn gốc.
3. **Bổ sung khối Học vụ & RBAC 4 tác nhân**:
   - `academic_years`, `school_classes`, `students`, `teachers` là bắt buộc để thực thi `BR-02` (chặn mượn khi học sinh chưa xếp lớp thuộc năm học hiện hành hoặc đã chuyển trường/tốt nghiệp khối 5, khối 9) và phân biệt giao diện theo cấp học (`PRIMARY` vs `SECONDARY`).
   - `roles`, `permissions`, `user_roles`, `role_permissions` là điều kiện tiên quyết để thi hành `BR-09` (tách biệt cổng tự phục vụ của Học sinh/Giáo viên khỏi toàn bộ API quản trị và nghiệp vụ Thủ thư).

### 4.3. Lộ trình Di trú Dữ liệu An toàn (NeonDB Phase 5)

1. **Tách nhánh thử nghiệm trên NeonDB**: Tạo branch riêng từ production trên NeonDB Console (`branching`) trước khi chạy bất kỳ migration nào.
2. **Khởi tạo Schema mới & Seed dữ liệu nền**: Áp dụng Prisma migration tạo 22 bảng mới, sau đó seed sẵn 4 `roles`, 17 `permissions`, bảng nối `role_permissions`, 3 cấu hình mặc định trong `library_policies`, 1 `academic_years` hiện hành và 1 `school_classes` tạm (`Chưa phân lớp`) cho dữ liệu học sinh cũ.
3. **Backfill theo thứ tự phụ thuộc khóa ngoại (Idempotent Script)**:
   - Bước 1: `users` -> `user_roles` -> `teachers` / `students`.
   - Bước 2: `categories`, `publishers`, `authors` -> `books` -> `book_authors` -> `book_copies`.
   - Bước 3: `borrow_requests` -> `borrow_request_items` -> `borrow_transactions` -> `borrow_items`.
   - Bước 4: `notifications` -> `audit_logs`.
4. **Kiểm chứng đối soát (Reconciliation)**: So sánh tổng số đầu sách/bản sao (`COUNT(legacy.books) == COUNT(target.book_copies)`), tổng số phiếu đang mượn (`BORROWED`/`OVERDUE`) chưa trả và kiểm tra không có bản sao nào vi phạm Partial Unique Index `uq_borrow_items_active_copy` trước khi cắt chuyển ứng dụng.
