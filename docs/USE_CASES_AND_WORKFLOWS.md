# Đặc Tả Use Cases & Luồng Nghiệp Vụ (Workflows) — LMS Thư Viện Đại Học

Tài liệu phân tích tác nhân (Actors), ma trận phân quyền RBAC 3 tầng, sơ đồ Use Case tổng quát, bảng đặc tả chi tiết 12 Use Cases cốt lõi và các sơ đồ hoạt động (Activity/Workflow Diagrams) của hệ thống **LMS Thư Viện**.

---

## 1. Tác Nhân Hệ Thống (Actors) & Ma Trận Phân Quyền RBAC

Hệ thống phục vụ môi trường **Thư viện Đại học** (nâng cấp từ mô hình phổ thông lên mô hình đại học với đối tượng **Sinh viên** tự đăng ký tài khoản trực tuyến và liên kết thẻ thư viện 1–1), chia thành 3 vai trò chính được bảo vệ bằng `JwtAuthGuard` + `RolesGuard`:

| Nhóm chức năng | Quản trị viên (`ADMIN`) | Thủ thư (`LIBRARIAN`) | Sinh viên / Độc giả (`STUDENT` / `READER`) |
| --- | :---: | :---: | :---: |
| Tự đăng ký tài khoản Sinh viên (`POST /auth/register`) | — | — | ✅ (Công khai) |
| Đăng nhập Email + Mật khẩu & Quên mật khẩu OTP 6 số | ✅ | ✅ | ✅ (`STUDENT`) |
| Đăng nhập nhanh bằng Email + Số thẻ thư viện | — | — | ✅ (`READER`) |
| Quản trị Người dùng & Phân quyền (`/users`, khóa/mở khóa) | ✅ | ❌ (`403`) | ❌ (`403`) |
| Sao lưu & Khôi phục toàn hệ thống (`/system`) | ✅ | ❌ (`403`) | ❌ (`403`) |
| Quản lý Danh mục Sách & Nhà cung cấp (`/catalog`, `/suppliers`) | ✅ | ✅ | Chỉ tra cứu (`GET /books`) |
| Quản lý Hồ sơ Độc giả (`/readers`) | ✅ | ✅ | Chỉ xem hồ sơ cá nhân (`/portal`) |
| Lập phiếu mượn, Trả sách (toàn phần/từng cuốn), Gia hạn tại quầy | ✅ | ✅ | ❌ (`403`) |
| Quản lý Hàng chờ Đặt trước & Chuyển thành phiếu mượn (`fulfill`) | ✅ | ✅ | Tự đặt trước / hủy của bản thân |
| Tự gia hạn trực tuyến & Nhận gợi ý học liệu cá nhân hóa (`/portal`) | — | — | ✅ |
| Quản lý Tiền phạt, Tính phạt Strategy & Thu phạt (`/fines`) | ✅ | ✅ | Chỉ xem khoản phạt cá nhân |
| Báo cáo thống kê, Biểu đồ, Xuất CSV/PDF, Audit Log | ✅ | ✅ | ❌ (`403`) |

---

## 2. Sơ Đồ Use Case Tổng Quát (UML Use Case Diagram)

```mermaid
flowchart LR
    Admin(("Quản trị viên<br/>(ADMIN)"))
    Lib(("Thủ thư<br/>(LIBRARIAN)"))
    Student(("Sinh viên / Độc giả<br/>(STUDENT / READER)"))

    subgraph LMS["Hệ thống Quản lý Thư viện Đại học — LMS Thư Viện"]
        UC01["UC-01: Đăng nhập, Khóa brute-force & Quên mật khẩu OTP"]
        UC02["UC-02: Sinh viên tự đăng ký tài khoản & Cấp thẻ tự động"]
        UC03["UC-03: Quản lý Người dùng & Phân quyền RBAC (Khóa/Mở khóa)"]
        UC04["UC-04: Quản lý Danh mục Sách & Nhà cung cấp"]
        UC05["UC-05: Tra cứu tài liệu & Gợi ý sách liên quan"]
        UC06["UC-06: Lập phiếu mượn & Hủy phiếu trong 10 phút"]
        UC07["UC-07: Trả sách (Toàn phần / Từng cuốn) & Tính phạt Strategy"]
        UC08["UC-08: Gia hạn sách (Tại quầy & Trực tuyến)"]
        UC09["UC-09: Đặt trước sách & Chuyển thành phiếu mượn (Fulfill)"]
        UC10["UC-10: Quản lý Tiền phạt & Thu phạt"]
        UC11["UC-11: Báo cáo thống kê, Biểu đồ, Xuất CSV/PDF & Audit Log"]
        UC12["UC-12: Sao lưu & Khôi phục dữ liệu JSON (Backup/Restore)"]
    end

    Admin --> UC01
    Admin --> UC03
    Admin --> UC12
    Admin --> UC04
    Admin --> UC06
    Admin --> UC07
    Admin --> UC08
    Admin --> UC09
    Admin --> UC10
    Admin --> UC11

    Lib --> UC01
    Lib --> UC04
    Lib --> UC05
    Lib --> UC06
    Lib --> UC07
    Lib --> UC08
    Lib --> UC09
    Lib --> UC10
    Lib --> UC11

    Student --> UC01
    Student --> UC02
    Student --> UC05
    Student --> UC08
    Student --> UC09
```

---

## 3. Đặc Tả Chi Tiết Các Use Cases Cốt Lõi

| Mã UC | Tên Use Case | Tác nhân | Điều kiện tiên quyết | Luồng chính (Main Flow) | Luồng ngoại lệ / Bất biến (Exception & Invariants) | OOAD Pattern áp dụng |
| --- | --- | --- | --- | --- | --- | --- |
| **UC-01** | Đăng nhập & Quên mật khẩu OTP | Admin, Thủ thư, Sinh viên | Đã có tài khoản `User` hoạt động (`isActive = true`) | 1. Nhập Email + Mật khẩu.<br>2. Hệ thống xác thực `bcrypt`, kiểm tra `isActive` và `Reader.status`.<br>3. Cấp Stateless JWT (kèm `readerId`/`readerCard` nếu là Sinh viên).<br>4. Quên mật khẩu: sinh OTP 6 số ký bằng `challengeToken` (10 phút), xác thực OTP và băm mật khẩu mới. | Sai quá 5 lần liên tiếp → khóa 15 phút (`429 Too Many Requests`). Tài khoản bị khóa → từ chối (`403 Forbidden`). | **Strategy** (`EmailNotificationStrategy`), **Observer** (`AuditEventPayload`) |
| **UC-02** | Sinh viên tự đăng ký tài khoản | Sinh viên (Khách) | Email chưa tồn tại trong bảng `users` | 1. Mở `/register`, nhập Họ tên, MSSV, Khoa/Ngành, Email, SĐT, Mật khẩu.<br>2. Trong `$transaction`: kiểm tra hoặc tạo mới hồ sơ `Reader` (`STUDENT`) kèm mã `RD-*` và số thẻ `LIB-YYYY-XXX`; tạo `User` (`STUDENT`) liên kết 1–1 (`readerId`).<br>3. Trả về JWT đăng nhập thẳng vào `/portal`. | Email trùng → `409 Conflict`. Mật khẩu < 6 ký tự → `400 Bad Request`. Nếu `Reader` cùng email đã tồn tại từ trước, hệ thống tự liên kết giữ nguyên lịch sử mượn. | **Factory** (`DomainIdFactory`), **Observer** (`AUDIT_RECORDED`, `NOTIFICATION_CREATED`) |
| **UC-03** | Quản lý Người dùng & Phân quyền RBAC | Admin | Đã đăng nhập với `roleEnum = ADMIN` | 1. Xem danh sách toàn bộ `ADMIN`, `LIBRARIAN`, `STUDENT`, lọc vai trò & tìm theo tên/email/MSSV/số thẻ.<br>2. Tạo/sửa người dùng (nếu tạo Sinh viên tự cấp thẻ `Reader`).<br>3. Khóa/Mở khóa nhanh (`PATCH /users/:id/toggle-status`) đồng bộ `User.isActive` ↔ `Reader.status`. | Chặn tự xóa/tự khóa chính mình; chặn xóa, hạ quyền hoặc khóa tài khoản `ADMIN` hoạt động cuối cùng (`400 Bad Request`). Thủ thư/Sinh viên gọi API → `403`. | **Observer** (`AUDIT_RECORDED`), **Factory** (`DomainIdFactory`) |
| **UC-04** | Quản lý Danh mục Sách & Nhà cung cấp | Admin, Thủ thư | Đã đăng nhập nhân sự | 1. Thêm/sửa sách, upload ảnh bìa, gắn nhà cung cấp, chuyển trạng thái `AVAILABLE` ↔ `MAINTENANCE`.<br>2. Xóa sách chưa có lịch sử lưu thông. | Chặn xóa sách đang mượn hoặc đã tồn tại trong `loan_items`. | **Repository** (`BOOK_REPOSITORY`), **Observer** |
| **UC-05** | Tra cứu tài liệu & Gợi ý sách | Tất cả | Đã đăng nhập | 1. Lọc theo từ khóa, thể loại, trạng thái, phân trang, chế độ Bảng ↔ Lưới ảnh bìa.<br>2. Xem ngày dự kiến trả khi sách đang mượn và gợi ý tài liệu liên quan (`/books/:code/related`, `/portal/recommendations`). | Không tìm thấy sách → `404 Not Found`. | **Repository** (`IReadRepository`) |
| **UC-06** | Lập phiếu mượn & Hủy trong 10p | Admin, Thủ thư | Độc giả `ACTIVE`, không nợ phạt `UNPAID`, sách `AVAILABLE` | 1. Chọn độc giả & danh sách mã sách.<br>2. Kiểm tra hạn mức qua `BorrowingPolicyFactory` (SV 5 cuốn/14 ngày, GV 10 cuốn/30 ngày, Tự do 3 cuốn/7 ngày).<br>3. Kiểm tra từng sách qua `BookStateFactory.assertCanBorrow()`.<br>4. Trong `$transaction`: tạo `Loan` + `LoanItem[]`, chuyển sách sang `BORROWED`.<br>5. Cho phép hủy phiếu trong 10 phút đầu (`DELETE /loans/:id`). | Thẻ bị khóa, còn phạt chưa đóng, vượt hạn mức hoặc sách đang mượn/bảo trì → `400 Bad Request`. Hủy sau 10 phút → từ chối. | **Strategy** (`BorrowingPolicyFactory`), **State** (`BookStateFactory`), **Factory**, **Observer** |
| **UC-07** | Trả sách (Toàn phần / Từng cuốn) & Tính phạt | Admin, Thủ thư | Phiếu ở trạng thái `BORROWED` hoặc `OVERDUE` | 1. Chọn trả cả phiếu (`PUT /loans/:id`) hoặc chọn từng cuốn (`POST /loans/:id/return-items`), nhập số sách hư hỏng nếu có.<br>2. Kiểm tra `LoanStateFactory.assertCanReturn()`.<br>3. Tính phạt qua `FineStrategyFactory` (SV 5.000đ, GV 3.000đ miễn 2 ngày ân hạn, Tự do 8.000đ + 50.000đ/cuốn hư hỏng).<br>4. Trong `$transaction`: cập nhật `LoanItem.returnedAt`, chuyển sách về `AVAILABLE`, đóng phiếu `RETURNED` khi trả đủ, sinh `Fine` nếu > 0.<br>5. Quét `Reservation` đang chờ để cảnh báo thủ thư. | Phiếu đã `RETURNED` → `ReturnedLoanState` ném `400 Bad Request`. | **State** (`LoanStateFactory`), **Strategy** (`FineStrategyFactory`), **Observer** |
| **UC-08** | Gia hạn sách (Quầy & Trực tuyến) | Thủ thư, Sinh viên/Độc giả | Phiếu chưa trả, không có người khác đặt trước | 1. Kiểm tra `LoanStateFactory.assertCanRenew(renewCount)` (`BORROWED` tối đa 2 lần, `OVERDUE` tối đa 1 lần tại quầy).<br>2. Kiểm tra hàng chờ `Reservation` `PENDING` của độc giả khác.<br>3. Cộng thêm 7 / 14 / 21 ngày và tăng `renewCount`. | Độc giả tự gia hạn khi đã quá hạn → chặn (`400`), yêu cầu xử lý tại quầy. Có người đặt trước hoặc vượt số lần gia hạn → chặn (`400`). | **State** (`LoanStateFactory`), **Observer** |
| **UC-09** | Đặt trước & Chuyển thành phiếu mượn (`Fulfill`) | Thủ thư, Sinh viên/Độc giả | Sách không ở trạng thái `MAINTENANCE` | 1. Tạo đặt trước (`PENDING`) sau khi qua `BookStateFactory.assertCanReserve()`.<br>2. Khi sách trả về, thủ thư báo nhận (`NOTIFIED`) qua `NotificationDispatcherService` (In-App + Email).<br>3. Chuyển trực tiếp sang phiếu mượn (`POST /reservations/:id/fulfill`) trong 1 `$transaction`. | Đặt trùng cùng cuốn khi đang `PENDING`/`NOTIFIED` → chặn (`400`). Sách `MAINTENANCE` → chặn (`400`). | **State** (`BookStateFactory`), **Strategy** (`NotificationDispatcherService`, `BorrowingPolicyFactory`) |
| **UC-10** | Quản lý & Thu tiền phạt | Admin, Thủ thư | Có bản ghi `Fine` | 1. Tính thử bằng bộ tính Strategy (`POST /fines/calculate`), tạo thủ công hoặc tự động sinh từ UC-07.<br>2. Xác nhận thu tiền (`PATCH /fines/:id/paid`) ghi nhận `paidAt`.<br>3. Miễn/xóa khoản phạt chưa thu (`UNPAID`). | Chặn xóa khoản phạt đã thu (`PAID`) để bảo toàn đối soát kế toán. | **Strategy** (`FineStrategyFactory`), **Observer** |
| **UC-11** | Báo cáo thống kê & Audit Log | Admin, Thủ thư | Đã đăng nhập nhân sự | 1. Xem KPI tổng hợp theo bộ lọc Từ ngày – Đến ngày – Thể loại, biểu đồ lưu thông 6 tháng, Top 5 sách/độc giả, phiếu quá hạn.<br>2. Xuất CSV & In/Xuất PDF.<br>3. Tra cứu và xuất CSV `AuditLog`. | — | **Observer** (nguồn dữ liệu `audit_logs`) |
| **UC-12** | Sao lưu & Khôi phục dữ liệu | Admin | Đã đăng nhập `ADMIN` | 1. Xem thống kê tổng số bản ghi 10 bảng trên NeonDB.<br>2. Tải bản sao lưu JSON (`GET /system/backup`, tự động loại bỏ `passwordHash`).<br>3. Khôi phục từ file JSON snapshot (`POST /system/restore`) bằng chuỗi `upsert` theo đúng thứ tự khóa ngoại trong `$transaction`. | File JSON thiếu cấu trúc hợp lệ → `400 Bad Request`, rollback toàn bộ transaction. | **Prisma ACID Transaction**, **Observer** |

---

## 4. Sơ Đồ Luồng Nghiệp Vụ (End-to-End Business Workflows)

### 4.1. Workflow Đăng Ký Sinh Viên & Quản Lý Tài Khoản Thống Nhất

```mermaid
flowchart TD
    A["Sinh viên mở /register"] --> B["Nhập Họ tên, MSSV, Khoa, Email, SĐT, Mật khẩu"]
    B --> C{"Email đã tồn tại trong users?"}
    C -- Có --> D["Trả về 409 Conflict"]
    C -- Không --> E["Bắt đầu Prisma $transaction"]
    E --> F{"Email đã có hồ sơ Reader?"}
    F -- Có --> G["Cập nhật MSSV/Khoa & liên kết Reader cũ"]
    F -- Không --> H["DomainIdFactory sinh RD-XXXX & thẻ LIB-YYYY-XXX"]
    G --> I["Tạo User (role=STUDENT, isActive=true, readerId)"]
    H --> I
    I --> J["Commit Transaction + Emit AuditLog & Notification"]
    J --> K["Cấp JWT (role=student, readerId, readerCard)"]
    K --> L["Tự động vào Cổng Sinh Viên (/portal)"]

    M["Admin mở /users"] --> N{"Hành động quản trị"}
    N -- "Khóa / Mở khóa" --> O["PATCH /users/:id/toggle-status"]
    O --> P["Đồng bộ User.isActive ↔ Reader.status trong $transaction"]
    N -- "Thêm / Sửa / Xóa" --> Q["Kiểm tra bất biến: không tự xóa/khóa & giữ ≥ 1 Admin"]
```

### 4.2. Workflow Lưu Thông Trọn Vòng Đời (Đặt Trước → Mượn → Gia Hạn → Trả Từng Cuốn → Tính Phạt)

```mermaid
flowchart TD
    Start(["Bắt đầu nhu cầu mượn sách"]) --> CheckBook{"Trạng thái sách?"}
    CheckBook -- MAINTENANCE --> DenyM["Chặn mượn & đặt trước (MaintenanceBookState)"]
    CheckBook -- BORROWED --> Res["Tạo Reservation (PENDING)"]
    Res --> WaitReturn["Chờ sách trả về → Thủ thư gửi thông báo (NOTIFIED)"]
    WaitReturn --> Fulfill["POST /reservations/:id/fulfill → Tạo phiếu mượn"]

    CheckBook -- AVAILABLE --> CheckReader{"Thẻ ACTIVE & Không nợ phạt & Đủ hạn mức?"}
    CheckReader -- Không --> DenyR["Từ chối lập phiếu (400 Bad Request)"]
    CheckReader -- Đạt --> CreateLoan["Tạo Loan + LoanItem[] & Book=BORROWED ($transaction)"]

    CreateLoan --> Action{"Hành động trên phiếu"}
    Fulfill --> Action

    Action -- "Hủy trong 10p" --> Cancel["DELETE /loans/:id → Hoàn sách AVAILABLE"]
    Action -- "Gia hạn" --> RenewCheck{"LoanState.assertCanRenew & Không có Reservation?"}
    RenewCheck -- Không --> DenyRenew["Từ chối gia hạn (400)"]
    RenewCheck -- Đạt --> RenewOK["Cộng 7/14/21 ngày & renewCount + 1"]

    Action -- "Trả từng cuốn / Trả hết" --> ReturnState["LoanState.assertCanReturn()"]
    ReturnState --> CalcFine["FineStrategyFactory.calculate(overdueDays, count, damaged)"]
    CalcFine --> TxReturn["$transaction: cập nhật returnedAt, Book=AVAILABLE, đóng Loan nếu trả đủ"]
    TxReturn --> HasFine{"Phát sinh tiền phạt > 0?"}
    HasFine -- Có --> CreateFine["Tạo Fine (UNPAID) → Thu tiền tại /fines"]
    HasFine -- Không --> CheckQueue{"Có Reservation PENDING?"}
    CreateFine --> CheckQueue
    CheckQueue -- Có --> NotifyStaff["Observer phát cảnh báo thủ thư báo độc giả đến nhận"]
    CheckQueue -- Không --> End(["Hoàn tất chu trình lưu thông"])
    NotifyStaff --> End
```
