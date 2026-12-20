# ADR-0001: Tập trung hóa 5 Design Patterns cốt lõi tại `backend/src/core/`

Trạng thái: Accepted
Ngày: 2026-12-10
Môn học: Thiết kế Hệ thống Hướng Đối Tượng (TKPMHĐT)

## 1. Bối cảnh

Nghiệp vụ thư viện có nhiều quy tắc thay đổi theo nhóm bạn đọc và trạng thái dữ liệu:

- Mức phạt quá hạn và số ngày ân hạn khác nhau giữa `Sinh viên`, `Giảng viên` và `Độc giả tự do`.
- Hạn mức mượn đồng thời và số ngày mượn mặc định khác nhau theo hạng bạn đọc.
- Quy tắc chuyển trạng thái của Sách (`AVAILABLE`, `BORROWED`, `MAINTENANCE`) và Phiếu mượn (`BORROWED`, `OVERDUE`, `RETURNED`).
- Nhu cầu ghi Audit Log và gửi thông báo đa kênh (In-App, Email) tách khỏi luồng xử lý chính.

Nếu viết trực tiếp bằng chuỗi `if/else` trong `LoansService`, `ReservationsService` và `FinesService`, mã nguồn sẽ khó mở rộng khi thêm chính sách mới và khó viết unit test cô lập.

## 2. Quyết định

Tổ chức một `@Global()` module dùng chung tại `backend/src/core/core.module.ts` gồm 5 nhóm mẫu thiết kế độc lập với tầng controller và Prisma:

1. Strategy Pattern: `FineStrategyFactory`, `BorrowingPolicyFactory`, `NotificationDispatcherService`.
2. State Pattern: `LoanStateFactory`, `BookStateFactory`.
3. Factory Pattern: `DomainIdFactory` và các Factory ánh xạ Enum sang Strategy hoặc State.
4. Observer Pattern: `EventEmitter2` với `DomainEvents` và `DomainEventListeners`.
5. Repository Pattern: `IReadRepository`, `IWriteRepository` và `IRepository` (tuân thủ ISP và DIP).

## 3. Hệ quả

Khi cần thêm hạng độc giả mới, chỉ cần tạo lớp con kế thừa `BaseFineStrategy` và `IBorrowingPolicyStrategy` mà không sửa code cũ trong `LoansService`. Toàn bộ các lớp trong `core/` cũng chạy unit test trực tiếp được mà không cần khởi động NestJS container hay kết nối database. Đổi lại, số lượng tệp trong `backend/src/core/` tăng lên, nhưng các controller và service nghiệp vụ ở từng module giữ được kích thước gọn và dễ đọc.
