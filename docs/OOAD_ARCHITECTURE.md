# Thiết Kế Hệ Thống Hướng Đối Tượng — LMS Thư Viện

Tài liệu đặc tả kiến trúc hướng đối tượng (OOAD), các nguyên lý **SOLID**, **Design Patterns**, lược đồ **ERD** và **UML Diagrams** cho đồ án môn **Thiết kế hệ thống hướng đối tượng**.

---

## 1. Tổng Quan Kiến Trúc

Hệ thống **LMS Thư Viện** được phục dựng từ bản cũ (React Vite + Laravel + SQLite) sang kiến trúc hiện đại tách biệt hoàn toàn Frontend và Backend:

| Thành phần | Công nghệ | Vai trò |
|---|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Chart.js | Giao diện quản trị 22 màn hình, xác thực JWT, biểu đồ thống kê |
| **Backend** | NestJS 11, TypeScript, Passport JWT, EventEmitter2, Swagger | Xử lý nghiệp vụ theo kiến trúc phân lớp hướng đối tượng & REST API |
| **Database** | NeonDB (Serverless PostgreSQL) + Prisma ORM 6 | Lưu trữ dữ liệu quan hệ chuẩn hóa (10 bảng có khóa ngoại & enum) |

---

## 2. Áp Dụng Nguyên Lý SOLID

| Nguyên lý | Cách hiện thực trong Backend (`backend/src/`) |
|---|---|
| **S — Single Responsibility Principle** | Tách biệt Controller (HTTP/DTO), Service (nghiệp vụ), Repository (truy vấn DB), Mapper (chuyển đổi Enum <-> nhãn tiếng Việt), và Event Listeners (ghi Audit Log & Notification tách rời khỏi nghiệp vụ mượn/trả). |
| **O — Open/Closed Principle** | Tính tiền phạt dùng `IFineCalculationStrategy` (`StudentFineStrategy`, `LecturerFineStrategy`, `PublicReaderFineStrategy`). Khi thêm hạng độc giả mới (ví dụ VIP/Nghiên cứu sinh), chỉ cần tạo class Strategy mới mà không sửa code tính phạt cũ. |
| **L — Liskov Substitution Principle** | Mọi implementation của `IFineCalculationStrategy`, `ILoanState`, `IBookState`, `INotificationChannelStrategy` và `IRepository` đều có thể thay thế hoàn toàn interface cha mà không làm hỏng hợp đồng (contract). |
| **I — Interface Segregation Principle** | `repository.interface.ts` tách riêng `IReadRepository<T, ID>` và `IWriteRepository<T, ID, C, U>`, giúp các module chỉ đọc không bị ép phụ thuộc phương thức ghi. |
| **D — Dependency Inversion Principle** | `BooksService` và `ReadersService` phụ thuộc vào abstraction (`BOOK_REPOSITORY`, `READER_REPOSITORY`) thay vì phụ thuộc trực tiếp vào `PrismaService`, inject thông qua NestJS DI Container. |

---

## 3. Áp Dụng 5 Design Patterns Cốt Lõi

| Design Pattern | Nhóm | Vị trí cài đặt | Bài toán giải quyết |
|---|---|---|---|
| **Strategy Pattern** | Behavioral | `backend/src/core/strategies/fine-calculation.strategy.ts`<br>`backend/src/core/strategies/borrowing-policy.strategy.ts`<br>`backend/src/core/strategies/notification-channel.strategy.ts` | Tính tiền phạt theo nhóm độc giả (SV 5.000đ, GV 3.000đ miễn 2 ngày, Tự do 8.000đ + hư hỏng 50.000đ), chính sách hạn mức mượn (SV 5 cuốn/14 ngày, GV 10 cuốn/30 ngày, Tự do 3 cuốn/7 ngày), và gửi thông báo đa kênh (In-App / Email). |
| **State Pattern** | Behavioral | `backend/src/core/states/loan.state.ts`<br>`backend/src/core/states/book.state.ts` | Đóng gói luật chuyển trạng thái hợp lệ cho Sách (`AVAILABLE` / `BORROWED` / `MAINTENANCE`) và Phiếu mượn (`BORROWED` / `OVERDUE` / `RETURNED`), chặn mượn sách đang bảo trì hoặc gia hạn vượt quá 2 lần. |
| **Observer Pattern** | Behavioral | `backend/src/core/events/domain-events.ts`<br>`backend/src/core/events/event-listeners.service.ts` | Các Service phát sự kiện miền (`domain.audit.recorded`, `domain.notification.created`); `DomainEventListeners` tự động ghi bảng `audit_logs` và `notifications` bất đồng bộ. |
| **Factory Pattern** | Creational | `backend/src/core/factories/domain-id.factory.ts`<br>`FineStrategyFactory`, `LoanStateFactory`, `BookStateFactory` | Tập trung hóa logic khởi tạo mã nghiệp vụ (`LN-`, `RD-`, `FN-`, `RS-`, `LIB-YYYY-XXX`) và ánh xạ Strategy/State tương ứng. |
| **Repository Pattern** | Structural / Enterprise | `backend/src/core/interfaces/repository.interface.ts`<br>`backend/src/modules/books/repositories/`<br>`backend/src/modules/readers/repositories/` | Tách biệt tầng truy cập dữ liệu Prisma khỏi tầng logic nghiệp vụ, dễ viết Unit Test với mock repository. |

---

## 4. Sơ Đồ Lớp (UML Class Diagram — Core OO Patterns)

```mermaid
classDiagram
    class IFineCalculationStrategy {
        <<interface>>
        +strategyName: string
        +dailyRate: number
        +graceDays: number
        +calculate(input: FineCalculationInput) FineCalculationResult
    }
    class BaseFineStrategy {
        <<abstract>>
        +damageFeePerBook: number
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
    FineStrategyFactory --> IFineCalculationStrategy : creates

    class ILoanState {
        <<interface>>
        +status: LoanStatus
        +maxRenewals: number
        +assertCanRenew(count: number) void
        +assertCanReturn() void
    }
    class BorrowedLoanState
    class OverdueLoanState
    class ReturnedLoanState
    class LoanStateFactory {
        +getState(status: LoanStatus) ILoanState
    }

    ILoanState <|.. BorrowedLoanState
    ILoanState <|.. OverdueLoanState
    ILoanState <|.. ReturnedLoanState
    LoanStateFactory --> ILoanState : resolves

    class IBookState {
        <<interface>>
        +assertCanBorrow(code: string) void
        +assertCanReserve(code: string) void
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

    class LoansService {
        +create(dto) Loan
        +update(id, dto) Loan
        +previewReturnFine(id, damagedBooks) FineCalculationResult
    }
    LoansService --> FineStrategyFactory
    LoansService --> LoanStateFactory
    LoansService --> BookStateFactory
```

---

## 5. Sơ Đồ Cơ Sở Dữ Liệu (ERD — NeonDB PostgreSQL)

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
        enum role
    }
    SUPPLIERS {
        string id PK
        string name
        string contact
        string phone
        string email
        int book_count
        enum status
    }
    BOOKS {
        string code PK
        string cover
        string title
        string author
        string category
        int publish_year
        enum status
        string supplier_id FK
    }
    READERS {
        string id PK
        string name
        string card UK
        string phone
        string email UK
        enum type
        enum status
    }
    LOANS {
        string id PK
        string reader_id FK
        int created_by_id FK
        date loan_date
        date due_date
        date return_date
        int renew_count
        enum status
    }
    LOAN_ITEMS {
        int id PK
        string loan_id FK
        string book_code FK
        datetime returned_at
    }
    FINES {
        string id PK
        string loan_id FK
        string reader_id FK
        int amount
        string reason
        enum status
        date issued_date
    }
    RESERVATIONS {
        string id PK
        string book_code FK
        string reader_id FK
        string reader_name
        string email
        enum status
    }
    NOTIFICATIONS {
        string id PK
        string title
        string message
        enum type
        boolean is_read
    }
    AUDIT_LOGS {
        string id PK
        string action
        string details
        string actor_name
        int user_id FK
    }
```

---

## 6. Sơ Đồ Tuần Tự (Sequence Diagram — Quy Trình Trả Sách & Tính Phạt)

```mermaid
sequenceDiagram
    actor Librarian as Thủ thư (Next.js UI)
    participant Controller as LoansController
    participant Service as LoansService
    participant State as LoanStateFactory
    participant Strategy as FineStrategyFactory
    participant DB as NeonDB (Prisma Transaction)
    participant Observer as DomainEventListeners

    Librarian->>Controller: PUT /api/loans/:id (status="Đã trả", damagedBooks)
    Controller->>Service: update(id, dto, user)
    Service->>DB: findUnique(loan + reader + items)
    Service->>State: getState(currentStatus).assertCanReturn()
    State-->>Service: OK (valid transition)
    Service->>Strategy: getStrategy(reader.type).calculate(overdueDays, bookCount, damagedBooks)
    Strategy-->>Service: FineCalculationResult (amount, reason)
    Service->>DB: $transaction: update Loan=RETURNED, Books=AVAILABLE, create Fine (if amount > 0)
    DB-->>Service: Updated Loan + Fine
    Service-->>Observer: emit(AUDIT_RECORDED) & emit(NOTIFICATION_CREATED)
    Observer->>DB: insert AuditLog & Notification
    Service-->>Librarian: 200 OK (Loan + generatedFine)
```

---

## 7. Ma Trận Nghiệp Vụ Đầy Đủ 10 Đối Tượng

| Đối tượng | Nghiệp vụ & Luật kinh doanh đã hoàn thiện |
|---|---|
| **User (Nhân sự)** | Đăng nhập JWT, hồ sơ, đổi mật khẩu, quản trị nhân sự RBAC (`RolesGuard` chỉ cho `ADMIN` tạo/sửa/đổi vai trò/reset mật khẩu/xóa, chặn xóa Admin cuối cùng). |
| **Book (Sách)** | CRUD + upload ảnh bìa Base64 tương thích Vercel, lọc đa tiêu chí, chuyển trạng thái bảo trì, xem lịch sử mượn trả & hàng chờ đặt trước, chặn xóa sách đang mượn hoặc đã có lịch sử lưu thông. |
| **Reader (Độc giả)** | CRUD + kiểm tra trùng Email/Số thẻ, khóa/mở khóa thẻ nhanh, hiển thị hạn mức mượn theo Strategy (`BorrowingPolicyFactory`) và tổng nợ phạt, chặn xóa độc giả đã có lịch sử. |
| **Loan (Mượn trả)** | Lập phiếu kiểm tra thẻ hoạt động + chặn nợ phạt chưa đóng + kiểm tra hạn mức mượn + State Pattern sách; trả sách tự động tính phạt Strategy Pattern & báo động hàng chờ đặt trước; gia hạn tối đa 2 lần; thao tác trực tiếp tại trang chi tiết phiếu. |
| **Reservation (Đặt trước)** | Đặt trước từ sách (chặn sách bảo trì), quản lý hàng chờ tập trung (`/reservations`), gửi thông báo đến nhận qua `NotificationDispatcherService`, **chuyển trực tiếp thành phiếu mượn (`POST /reservations/:id/fulfill`)**, hủy/xóa. |
| **Fine (Tiền phạt)** | Tự động sinh khi trả trễ/hư hỏng, bộ tính thử Strategy Pattern, tạo thủ công, thu tiền phạt, hủy/miễn khoản phạt chưa thu (chặn xóa phạt đã thu để đảm bảo đối soát). |
| **Supplier (Nhà cung cấp)** | CRUD, tìm kiếm & lọc trạng thái, bật/tắt trạng thái hợp tác nhanh, xem danh sách đầu sách đang cung cấp. |
| **Notification (Thông báo)** | Tự động sinh qua Observer Pattern, tạo thông báo nội bộ, lọc Chưa đọc/Tất cả, đánh dấu đã đọc (1 hoặc tất cả), xóa thông báo. |
| **AuditLog (Nhật ký)** | Tự động ghi mọi hành động nghiệp vụ qua Observer Pattern, tìm kiếm + lọc theo hành động, xuất CSV kiểm toán. |
| **Report (Báo cáo)** | Tổng hợp KPI thật từ NeonDB, biểu đồ lưu thông 6 tháng, tỷ lệ kho sách & cơ cấu thể loại, Top 5 sách mượn nhiều, Top 5 độc giả tích cực, danh sách phiếu quá hạn, xuất CSV & In/PDF 1 click. |

---

## 8. Đối Chiếu Báo Cáo Đồ Án Cũ (`BaoCaoDoAn_HeTHongThuVien.docx`) & Nâng Cấp

| Hạng mục từ `BaoCaoDoAn_HeTHongThuVien.docx` | Hiện trạng bản cũ (React Vite + Laravel + MySQL) | Nâng cấp ở bản phục dựng (Next.js 15 + NestJS 11 + NeonDB + Vercel) |
|---|---|---|
| **UC-01 / RQ-05**: Bảo mật đăng nhập & chống brute-force | Chỉ lưu `localStorage`, không có JWT Guard, chưa khóa sau 5 lần sai | JWT + `Passport` + `bcryptjs` (cost 10) + khóa 15 phút sau 5 lần nhập sai liên tiếp (`AuthService`, 429 Too Many Requests). |
| **UC-02 / RQ-14 / RQ-15**: Tạo phiếu mượn, quét mã vạch, hủy trong 10p | Chưa kiểm tra hạn mức/nợ phạt, chưa có ô quét mã vạch, chưa có bảng 5 phiếu gần nhất, chưa có hủy trong 10p | Đầy đủ ô quét mã vạch USB (`Enter`), bảng **5 phiếu mượn gần nhất**, kiểm tra nợ phạt & hạn mức (`BorrowingPolicyFactory`), hủy phiếu trong 10 phút (`DELETE /api/loans/:id`). |
| **UC-03 / TC03**: Tra cứu sách, hạn trả dự kiến, phân trang, CSV | Chưa hiển thị ngày hẹn trả dự kiến của sách đang mượn | Hiển thị ngày **Dự kiến trả** khi sách đang mượn, phân trang 10 sách/trang, chế độ Bảng ↔ Lưới ảnh bìa, xuất CSV danh mục sách. |
| **UC-04 / TC06**: Gia hạn sách (7 / 14 / 21 ngày) | Chưa chặn khi có người đặt trước hoặc vượt số lần gia hạn | Chọn nhanh **7 / 14 / 21 ngày**, áp dụng **State Pattern** (tối đa 2 lần) & chặn gia hạn khi sách có phiếu đặt trước hoặc thẻ bị khóa. |
| **UC-05 / TC05**: Trả sách & tự động tính phạt | Chưa dùng Strategy Pattern cho từng nhóm độc giả | Tự động tính phạt theo **Strategy Pattern** (`Student` 5k / `Lecturer` 3k miễn 2 ngày / `Public` 8k + hư hỏng 50k), tự động cảnh báo hàng chờ đặt trước. |
| **UC-06 / RQ-23 / TC09**: Báo cáo, biểu đồ & Xuất PDF/CSV | Biểu đồ `monthly-loans` bị hardcode số liệu giả | Truy vấn thật từ NeonDB (6 tháng gần nhất, 3 biểu đồ Chart.js, Top 5 sách & độc giả, quá hạn), hỗ trợ **In / Xuất PDF** và **Xuất CSV**. |
| **UC-15**: In biên lai phiếu mượn | Chưa có mẫu in biên lai | Nút **In biên lai** ngay tại `/loans/[id]` với layout `@media print` chuẩn (ẩn Sidebar/Header, có khung ký tên). |
| **RQ-09**: Nhắc hạn trả sách trước 3 ngày | Chưa có endpoint quét & gửi nhắc hạn | Endpoint `POST /api/notifications/send-due-reminders` + nút **Nhắc hạn trả (3 ngày)** trên `/notifications` gửi qua `NotificationDispatcherService`. |
| **RQ-18**: Phân quyền RBAC | Chưa có quản trị tài khoản phân quyền | Module `UsersModule` bảo vệ bởi `RolesGuard` (`ADMIN` vs `LIBRARIAN`) + trang `/users`. |
| **Hiệu năng Cloud (Vercel + NeonDB)** | Chưa tối ưu vùng triển khai (`iad1` gọi sang NeonDB Singapore tốn 4–5s) | Ghim `"regions": ["sin1"]` (Singapore) cho cả Backend & Frontend, xác thực JWT stateless (0 DB query/request), gộp truy vấn `groupBy`, cache badge thông báo trên UI. |

---

## 9. Bảng Kết Quả Kiểm Thử Tự Động (Jest Unit Tests + Production Build)

- **Backend Jest (`npm test`)**: **9/9 test suites — 23/23 tests PASS**:
  - `auth.service.spec.ts` (UC-01: khóa tài khoản sau 5 lần đăng nhập sai)
  - `domain-id.factory.spec.ts` (Factory Pattern sinh mã `LN-`, `RD-`, `FN-`, `LIB-YYYY-XXX`)
  - `fine-calculation.strategy.spec.ts` (Strategy Pattern tính phạt SV / GV / Độc giả tự do + hư hỏng)
  - `borrowing-policy.strategy.spec.ts` (Strategy Pattern hạn mức mượn & thời hạn mặc định)
  - `loan.state.spec.ts` & `book.state.spec.ts` (State Pattern kiểm soát chuyển trạng thái)
  - `books.service.spec.ts` (Repository Pattern + DIP + Observer Pattern)
  - `users.service.spec.ts` (RBAC chặn tự xóa & xóa Admin cuối cùng)
  - `fines.service.spec.ts` (Chặn xóa khoản phạt đã thu tiền)
- **Frontend Next.js (`npm run build`)**: 24/24 App Router routes biên dịch thành công không lỗi TypeScript.


