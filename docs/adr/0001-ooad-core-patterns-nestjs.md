# ADR-0001: Tập Trung Hóa 5 Design Patterns Cốt Lõi Tại `backend/src/core/`

- **Trạng thái**: Accepted
- **Ngày**: 2026-12-10
- **Bối cảnh môn học**: Đồ án Thiết kế Hệ thống Hướng Đối Tượng (TKPMHĐT)

## 1. Bối cảnh (Context)

Nghiệp vụ thư viện đại học có nhiều quy tắc dễ biến thiên theo chính sách từng năm học:
- Mức phạt quá hạn và ngày ân hạn khác nhau giữa Sinh viên, Giảng viên và Độc giả tự do.
- Hạn mức mượn đồng thời và thời hạn mặc định khác nhau theo hạng độc giả.
- Quy tắc chuyển trạng thái chặt chẽ của Sách (`AVAILABLE` / `BORROWED` / `MAINTENANCE`) và Phiếu mượn (`BORROWED` / `OVERDUE` / `RETURNED`).
- Nhu cầu ghi Audit Log và gửi thông báo đa kênh (In-App / Email) cho hầu hết thao tác mà không làm phình to Services.

Nếu viết trực tiếp bằng `if/else` rải rác trong `LoansService`, `ReservationsService`, `FinesService`, mã nguồn sẽ vi phạm nguyên lý **OCP** và **SRP**, khó kiểm thử đơn vị và khó mở rộng.

## 2. Quyết định (Decision)

Tổ chức một `@Global()` module duy nhất (`backend/src/core/core.module.ts`) chứa 5 nhóm mẫu thiết kế tách biệt khỏi tầng HTTP và tầng dữ liệu:
1. **Strategy Pattern**: `FineStrategyFactory`, `BorrowingPolicyFactory`, `NotificationDispatcherService`.
2. **State Pattern**: `LoanStateFactory`, `BookStateFactory`.
3. **Factory Pattern**: `DomainIdFactory` và các Factory ánh xạ Enum ↔ Strategy/State.
4. **Observer Pattern**: `EventEmitter2` với `DomainEvents` + `DomainEventListeners`.
5. **Repository Pattern**: `IReadRepository` / `IWriteRepository` / `IRepository` (ISP + DIP).

## 3. Hệ quả (Consequences)

- **Ưu điểm**:
  - Thêm hạng độc giả mới (ví dụ Nghiên cứu sinh) chỉ cần tạo class con kế thừa `BaseFineStrategy` và `IBorrowingPolicyStrategy` mà không sửa `LoansService`.
  - 5 nhóm lớp lõi có thể kiểm thử đơn vị (Unit Test) trực tiếp không cần khởi chạy DB hay NestJS container (đạt 100% pass trong <12s).
- **Đánh đổi**:
  - Tăng nhẹ số lượng file trong `backend/src/core/`, nhưng bù lại giữ các feature controllers/services gọn gàng và dễ bảo trì.
