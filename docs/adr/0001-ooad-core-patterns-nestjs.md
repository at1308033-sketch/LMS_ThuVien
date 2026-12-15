# ADR-0001: Tập Trung Hóa 5 Design Patterns Cốt Lõi Tại `backend/src/core/`

- **Trạng thái**: Accepted
- **Ngày**: 2026-12-10
- **Bối cảnh môn học**: Đồ án Thiết kế Hệ thống Hướng Đối Tượng (TKPMHĐT)

## 1. Bối cảnh (Context)

Nghiệp vụ quản lý thư viện có nhiều luật kinh doanh biến thiên theo chính sách từng nhóm độc giả và vòng đời tài nguyên:
- Mức phạt quá hạn và số ngày ân hạn khác nhau giữa `Sinh viên`, `Giảng viên` và `Độc giả tự do`.
- Hạn mức mượn đồng thời và thời hạn mặc định khác nhau theo hạng độc giả.
- Luật chuyển trạng thái chặt chẽ của Sách (`AVAILABLE` / `BORROWED` / `MAINTENANCE`) và Phiếu mượn (`BORROWED` / `OVERDUE` / `RETURNED`).
- Nhu cầu ghi Audit Log và gửi thông báo đa kênh (In-App / Email) tách rời khỏi luồng nghiệp vụ chính.

Nếu đặt trực tiếp bằng chuỗi `if/else` trong `LoansService`, `ReservationsService`, `FinesService`, mã nguồn sẽ vi phạm nguyên lý **OCP** và **SRP**, khó mở rộng và khó kiểm thử đơn vị.

## 2. Quyết định (Decision)

Tổ chức một `@Global()` module duy nhất (`backend/src/core/core.module.ts`) chứa 5 nhóm mẫu thiết kế độc lập với tầng HTTP và tầng dữ liệu:
1. **Strategy Pattern**: `FineStrategyFactory`, `BorrowingPolicyFactory`, `NotificationDispatcherService`.
2. **State Pattern**: `LoanStateFactory`, `BookStateFactory`.
3. **Factory Pattern**: `DomainIdFactory` và các Factory phân giải Strategy/State.
4. **Observer Pattern**: `EventEmitter2` với `DomainEvents` + `DomainEventListeners`.
5. **Repository Pattern**: `IReadRepository` / `IWriteRepository` / `IRepository` (ISP + DIP).

## 3. Hệ quả (Consequences)

- **Ưu điểm**:
  - Thêm hạng độc giả mới chỉ cần tạo class con kế thừa `BaseFineStrategy` và `IBorrowingPolicyStrategy` mà không sửa `LoansService`.
  - Toàn bộ 5 nhóm lớp lõi có thể chạy Unit Test độc lập không cần khởi chạy DB hay NestJS container (đạt 100% pass trong ~11s).
- **Đánh đổi**:
  - Tăng nhẹ số file trong `backend/src/core/`, nhưng bù lại giữ 13 feature controllers/services gọn gàng và dễ bảo trì.
