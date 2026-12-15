# Đặc Tả Use Cases & Luồng Nghiệp Vụ (Workflows) — LMS Thư Viện

Tài liệu phân tích tác nhân (Actors), ma trận phân quyền RBAC 3 tầng (`ADMIN`, `LIBRARIAN`, `READER`), sơ đồ Use Case tổng quát, bảng đặc tả chi tiết 11 Use Cases cốt lõi và các sơ đồ hoạt động (Activity/Workflow Diagrams) của hệ thống **LMS Thư Viện**.

---

## 1. Tác Nhân Hệ Thống (Actors) & Ma Trận Phân Quyền RBAC

Hệ thống áp dụng cơ chế bảo vệ 3 lớp RBAC bằng `JwtAuthGuard` + `RolesGuard` kết hợp xác thực quyền sở hữu dữ liệu (chống IDOR) trên `PortalModule`:

| Nhóm chức năng | Quản trị viên (`ADMIN`) | Thủ thư (`LIBRARIAN`) | Độc giả (`READER` — Sinh viên / Giảng viên / Tự do) |
| --- | :---: | :---: | :---: |
| Đăng nhập Email + Mật khẩu & Quên mật khẩu OTP 6 số | ✅ | ✅ | — |
| Đăng nhập Cổng Độc Giả bằng Email + Số thẻ `LIB-YYYY-XXX` | — | — | ✅ |
| Quản trị Tài khoản Nhân sự & Phân quyền (`/users`) | ✅ | ❌ (`403`) | ❌ (`403`) |
| Sao lưu & Khôi phục toàn hệ thống (`/system`) | ✅ | ❌ (`403`) | ❌ (`403`) |
| Quản lý Danh mục Sách & Nhà cung cấp (`/catalog`, `/suppliers`) | ✅ | ✅ | Chỉ tra cứu (`GET /books`) |
| Quản lý Hồ sơ Độc giả & Thẻ (`/readers`: SV / GV / Tự do) | ✅ | ✅ | Chỉ xem hồ sơ cá nhân (`/portal`) |
| Lập phiếu mượn, Trả sách (toàn phần/từng cuốn), Gia hạn tại quầy | ✅ | ✅ | ❌ (`403`) |
| Quản lý Hàng chờ Đặt trước & Chuyển thành phiếu mượn (`fulfill`) | ✅ | ✅ | Tự đặt trước / hủy của bản thân |
| Tự gia hạn trực tuyến & Nhận gợi ý tài liệu cá nhân hóa (`/portal`) | — | — | ✅ |
| Quản lý Tiền phạt, Tính phạt Strategy & Thu phạt (`/fines`) | ✅ | ✅ | Chỉ xem khoản phạt cá nhân |
| Báo cáo thống kê, Biểu đồ, Xuất CSV/PDF, Audit Log | ✅ | ✅ | ❌ (`403`) |

---

## 2. Sơ Đồ Use Case Tổng Quát (UML Use Case Diagram)

```mermaid
flowchart LR
    Admin(("Quản trị viên<br/>(ADMIN)"))
    Lib(("Thủ thư<br/>(LIBRARIAN)"))
    Reader(("Độc giả<br/>(SV / GV / Tự do)"))

    subgraph LMS["Hệ thống Quản lý Thư viện — LMS Thư Viện"]
        UC01["UC-01: Đăng nhập JWT, Khóa brute-force & Quên mật khẩu OTP"]
        UC02["UC-02: Quản lý Nhân sự & Phân quyền RBAC (/users)"]
        UC03["UC-03: Quản lý Danh mục Sách & Nhà cung cấp"]
        UC04["UC-04: Quản lý Độc giả & Cấp thẻ thư viện (SV / GV / Tự do)"]
        UC05["UC-05: Tra cứu tài liệu & Gợi ý sách liên quan / cá nhân hóa"]
        UC06["UC-06: Lập phiếu mượn, In biên lai & Hủy phiếu trong 10p"]
        UC07["UC-07: Trả sách (Toàn phần / Từng cuốn) & Tính phạt Strategy"]
        UC08["UC-08: Gia hạn sách (Tại quầy & Trực tuyến trên /portal)"]
        UC09["UC-09: Đặt trước sách & Chuyển thành phiếu mượn (Fulfill)"]
        UC10["UC-10: Quản lý Tiền phạt, Thu phạt & Nhắc hạn trả 3 ngày"]
        UC11["UC-11: Báo cáo Biểu đồ, Xuất CSV/PDF, Audit Log & Backup/Restore"]
    end

    Admin --> UC01 & UC02 & UC03 & UC04 & UC06 & UC07 & UC08 & UC09 & UC10 & UC11
    Lib --> UC01 & UC03 & UC04 & UC05 & UC06 & UC07 & UC08 & UC09 & UC10 & UC11
    Reader --> UC01 & UC05 & UC08 & UC09
```

---

## 3. Đặc Tả Chi Tiết 11 Use Cases Cốt Lõi

| Mã UC | Tên Use Case | Tác nhân | Điều kiện tiên quyết | Luồng chính (Main Flow) | Luồng ngoại lệ / Bất biến (Exception & Invariants) | OOAD Pattern áp dụng |
| --- | --- | --- | --- | --- | --- | --- |
| **UC-01** | Đăng nhập, Chống Brute-force & Quên mật khẩu OTP | Admin, Thủ thư, Độc giả | Có tài khoản nhân sự hoặc thẻ độc giả `ACTIVE` | 1. Nhân sự nhập Email + Mật khẩu (`POST /auth/login`); Độc giả nhập Email + Số thẻ (`POST /auth/reader-login`).<br>2. Cấp Stateless JWT (0 DB query mỗi request).<br>3. Quên mật khẩu: sinh OTP 6 số + `challengeToken` (10p), xác thực OTP và băm mật khẩu mới. | Sai quá 5 lần liên tiếp → khóa 15 phút (`429 Too Many Requests`). Thẻ độc giả `LOCKED` → chặn vào `/portal` (`403 Forbidden`). | **Strategy** (`EmailNotificationStrategy`), **Observer** (`AuditEventPayload`) |
| **UC-02** | Quản lý Nhân sự & Phân quyền RBAC | Admin | Đã đăng nhập `ADMIN` | 1. Xem danh sách tài khoản nhân sự kèm số phiếu đã lập.<br>2. Tạo mới / cập nhật vai trò (`ADMIN` / `LIBRARIAN`) / đặt lại mật khẩu / xóa tài khoản. | Chặn tự xóa chính mình; chặn xóa hoặc hạ quyền tài khoản `ADMIN` cuối cùng (`400`). `LIBRARIAN`/`READER` gọi API → `403`. | **Observer** (`AUDIT_RECORDED`) |
| **UC-03** | Quản lý Danh mục Sách & Nhà cung cấp | Admin, Thủ thư | Đã đăng nhập nhân sự | 1. Thêm/sửa sách, upload ảnh bìa Base64, gán nhà cung cấp, bật/tắt trạng thái bảo trì (`MAINTENANCE`).<br>2. Xóa sách chưa có lịch sử lưu thông. | Chặn xóa sách đang mượn hoặc đã tồn tại trong `loan_items`. | **Repository** (`BOOK_REPOSITORY`), **Factory**, **Observer** |
| **UC-04** | Quản lý Độc giả & Thẻ thư viện | Admin, Thủ thư | Đã đăng nhập nhân sự | 1. Thêm/sửa độc giả thuộc 3 nhóm `Sinh viên` / `Giảng viên` / `Độc giả tự do`, tự cấp số thẻ `LIB-YYYY-XXX` khi để trống.<br>2. Khóa/mở khóa thẻ nhanh, xem hạn mức mượn và tổng nợ phạt. | Chặn trùng Email / Số thẻ (`409`); chặn xóa độc giả đã có lịch sử mượn/phạt. | **Repository** (`READER_REPOSITORY`), **Factory**, **Strategy** (`BorrowingPolicyFactory`) |
| **UC-05** | Tra cứu tài liệu & Gợi ý học liệu | Tất cả | Đã đăng nhập | 1. Tìm kiếm, lọc thể loại/trạng thái, chuyển chế độ Bảng ↔ Lưới ảnh bìa, xem ngày dự kiến trả.<br>2. Xem sách liên quan (`/books/:code/related`) hoặc Top 6 gợi ý cá nhân hóa (`/portal/recommendations`). | Không tìm thấy sách → `404 Not Found`. | **Repository** (`IReadRepository`) |
| **UC-06** | Lập phiếu mượn, In biên lai & Hủy trong 10p | Admin, Thủ thư | Độc giả `ACTIVE`, không nợ phạt `UNPAID`, sách `AVAILABLE` | 1. Chọn độc giả & danh sách sách; kiểm tra hạn mức qua `BorrowingPolicyFactory` (SV 5 cuốn/14d, GV 10 cuốn/30d, Tự do 3 cuốn/7d).<br>2. Kiểm tra từng sách qua `BookStateFactory.assertCanBorrow()`.<br>3. Trong `$transaction`: tạo `Loan` + `LoanItem[]`, chuyển sách sang `BORROWED`.<br>4. In biên lai (`@media print`) hoặc hủy phiếu trong 10 phút đầu. | Thẻ bị khóa, còn phạt chưa đóng, vượt hạn mức hoặc sách không sẵn sàng → `400`. Hủy sau 10 phút → từ chối. | **Strategy**, **State** (`BookStateFactory`), **Factory**, **Observer** |
| **UC-07** | Trả sách (Toàn phần / Từng cuốn) & Tính phạt | Admin, Thủ thư | Phiếu ở trạng thái `BORROWED` hoặc `OVERDUE` | 1. Chọn trả cả phiếu (`PUT /loans/:id`) hoặc trả từng cuốn (`POST /loans/:id/return-items`), nhập số sách hư hỏng.<br>2. Kiểm tra `LoanStateFactory.assertCanReturn()`.<br>3. Tính phạt qua `FineStrategyFactory` (SV 5k, GV 3k miễn 2 ngày ân hạn, Tự do 8k + hư hỏng 50k/cuốn).<br>4. Trong `$transaction`: cập nhật `LoanItem.returnedAt`, chuyển sách về `AVAILABLE`, đóng phiếu `RETURNED` khi trả đủ, sinh `Fine` nếu > 0, cảnh báo hàng chờ đặt trước. | Phiếu đã `RETURNED` → `ReturnedLoanState` ném `400 Bad Request`. | **State** (`LoanStateFactory`), **Strategy** (`FineStrategyFactory`), **Observer** |
| **UC-08** | Gia hạn sách (Tại quầy & Trực tuyến) | Thủ thư, Độc giả | Phiếu chưa trả, không có người khác đặt trước | 1. Kiểm tra `LoanStateFactory.assertCanRenew(renewCount)` (`BORROWED` tối đa 2 lần; `OVERDUE` tối đa 1 lần tại quầy).<br>2. Kiểm tra hàng chờ `Reservation` `PENDING` của người khác.<br>3. Cộng thêm 7 / 14 / 21 ngày (hoặc 7/15 ngày trên `/portal`) và tăng `renewCount`. | Độc giả tự gia hạn khi phiếu đã quá hạn → chặn (`400`), yêu cầu đến quầy. Có người đặt trước hoặc đạt giới hạn gia hạn → chặn (`400`). | **State** (`LoanStateFactory`), **Observer** |
| **UC-09** | Đặt trước & Chuyển thành phiếu mượn (`Fulfill`) | Thủ thư, Độc giả | Sách không ở trạng thái `MAINTENANCE` | 1. Tạo đặt trước (`PENDING`) sau khi qua `BookStateFactory.assertCanReserve()`.<br>2. Khi sách trả về, thủ thư thông báo nhận sách (`NOTIFIED`) qua `NotificationDispatcherService` (In-App + Email).<br>3. Chuyển trực tiếp sang phiếu mượn (`POST /reservations/:id/fulfill`) trong 1 `$transaction`. | Đặt trùng cùng cuốn đang `PENDING`/`NOTIFIED` → `400`. Sách `MAINTENANCE` → `400`. | **State** (`BookStateFactory`), **Strategy** (`NotificationDispatcherService`, `BorrowingPolicyFactory`) |
| **UC-10** | Tiền phạt & Nhắc hạn trả 3 ngày | Admin, Thủ thư | Có bản ghi `Fine` hoặc phiếu sắp đến hạn | 1. Tính thử bằng bộ tính Strategy (`POST /fines/calculate`), thu tiền (`PATCH /fines/:id/paid`), miễn phạt chưa thu.<br>2. Quét phiếu sắp đến hạn trong 3 ngày tới & gửi nhắc hạn (`POST /notifications/send-due-reminders`). | Chặn xóa khoản phạt đã thu (`PAID`) để đảm bảo đối soát tài chính. | **Strategy** (`FineStrategyFactory`, `NotificationDispatcherService`), **Observer** |
| **UC-11** | Báo cáo, Audit Log & Backup/Restore | Admin, Thủ thư (Backup chỉ Admin) | Đã đăng nhập đúng vai trò | 1. Xem KPI & 3 biểu đồ Chart.js lọc theo Từ ngày – Đến ngày – Thể loại, xuất CSV & In/PDF.<br>2. Tra cứu/xuất CSV `AuditLog`.<br>3. Admin tải JSON Backup (`GET /system/backup`, ẩn `passwordHash`) hoặc khôi phục trong `$transaction` (`POST /system/restore`). | File JSON restore sai cấu trúc → `400`, rollback toàn bộ transaction. | **Observer**, **Prisma ACID Transaction** |

---

## 4. Sơ Đồ Luồng Nghiệp Vụ (End-to-End Business Workflows)

### 4.1. Workflow Lưu Thông Trọn Vòng Đời (Đặt Trước → Mượn → Gia Hạn → Trả Từng Cuốn → Tính Phạt)

```mermaid
flowchart TD
    Start(["Nhu cầu mượn / tra cứu sách"]) --> CheckBook{"Trạng thái sách (BookStateFactory)?"}
    CheckBook -- MAINTENANCE --> DenyM["Chặn mượn & đặt trước (MaintenanceBookState)"]
    CheckBook -- BORROWED --> Res["Tạo Reservation (PENDING) tại /catalog hoặc /portal"]
    Res --> WaitReturn["Sách được trả → Thủ thư báo nhận (NOTIFIED)"]
    WaitReturn --> Fulfill["POST /reservations/:id/fulfill → Lập phiếu mượn"]

    CheckBook -- AVAILABLE --> CheckReader{"Thẻ ACTIVE & Không nợ phạt & Đủ hạn mức Strategy?"}
    CheckReader -- Không --> DenyR["Từ chối lập phiếu (400 Bad Request)"]
    CheckReader -- Đạt --> CreateLoan["$transaction: Tạo Loan + LoanItem[] & Book=BORROWED"]

    CreateLoan --> Action{"Thao tác trên phiếu mượn"}
    Fulfill --> Action

    Action -- "Hủy trong 10p" --> Cancel["DELETE /loans/:id → Hoàn sách AVAILABLE"]
    Action -- "Gia hạn" --> RenewCheck{"LoanState.assertCanRenew & Không có người đặt trước?"}
    RenewCheck -- Không --> DenyRenew["Từ chối gia hạn (400)"]
    RenewCheck -- Đạt --> RenewOK["Gia hạn 7/14/21 ngày & renewCount + 1"]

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

### 4.2. Workflow Xác Thực 2 Phân Hệ, Chống Brute-Force & Cổng Độc Giả Tự Phục Vụ

```mermaid
flowchart TD
    L["Người dùng truy cập /login"] --> Mode{"Chọn cổng đăng nhập"}
    Mode -- "Nhân viên / Admin" --> StaffIn["Nhập Email + Mật khẩu → POST /api/auth/login"]
    StaffIn --> Brute{"Sai liên tiếp ≥ 5 lần?"}
    Brute -- Có --> Lock15["Khóa tạm 15 phút (429 Too Many Requests)"]
    Brute -- Không --> VerifyPw{"Khớp bcrypt passwordHash?"}
    VerifyPw -- Sai --> IncFail["Tăng bộ đếm sai → 401 Unauthorized"]
    VerifyPw -- Đúng --> StaffJWT["Cấp Stateless JWT (ADMIN / LIBRARIAN) → /dashboard"]

    Mode -- "Quên mật khẩu" --> OTP1["POST /auth/forgot-password → OTP 6 số + challengeToken (10p)"]
    OTP1 --> OTP2["POST /auth/reset-password → Đổi passwordHash & xóa khóa"]

    Mode -- "Cổng Độc Giả" --> ReaderIn["Nhập Email + Số thẻ LIB-YYYY-XXX → POST /api/auth/reader-login"]
    ReaderIn --> CheckCard{"Thẻ hợp lệ & status = ACTIVE?"}
    CheckCard -- "LOCKED" --> DenyCard["403 Forbidden (Liên hệ thủ thư mở khóa)"]
    CheckCard -- "ACTIVE" --> ReaderJWT["Cấp Stateless JWT (READER + readerId) → /portal"]
    ReaderJWT --> PortalAct["Tra cứu • Gợi ý cá nhân hóa • Đặt trước • Tự gia hạn"]
```
