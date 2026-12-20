# ADR-0003: Chuẩn hóa 10 bảng PostgreSQL (3NF) và giao dịch `$transaction`

Trạng thái: Accepted
Ngày: 2026-12-10

## 1. Bối cảnh

Một phiếu mượn có thể gồm nhiều cuốn sách và bạn đọc có thể trả lẻ từng cuốn ở các ngày khác nhau. Ngoài ra, các nghiệp vụ như lập phiếu mượn, trả sách kèm sinh tiền phạt, chuyển đặt trước thành phiếu mượn (`fulfill`) và khôi phục bản sao lưu đều cập nhật nhiều bảng cùng lúc. Nếu cập nhật tách rời, lỗi giữa chừng sẽ làm lệch trạng thái sách (`BORROWED` nhưng không có phiếu đang mở).

## 2. Quyết định

1. Tách quan hệ nhiều-nhiều giữa `loans` và `books` thành bảng nối `loan_items` có ràng buộc duy nhất `@@unique([loanId, bookCode])` và cột `returnedAt: DateTime?` để theo dõi từng cuốn sách trong phiếu.
2. Cấu hình ràng buộc khóa ngoại theo ngữ nghĩa dữ liệu: dùng `onDelete: Restrict` cho `Loan` với `Reader`, `LoanItem` với `Book`, `Fine` với `Reader` để giữ lịch sử lưu thông và tài chính; dùng `onDelete: SetNull` cho `Book` với `Supplier`, `Loan` với `User`, `AuditLog` với `User` để không mất dữ liệu thống kê khi xóa bản ghi phụ.
3. Bọc toàn bộ thao tác đa bảng trong `prisma.$transaction` tại `LoansService.create`, `LoansService.update`, `LoansService.returnItems`, `ReservationsService.fulfill` và `SystemBackupService.restoreBackup`.
4. Tạo chỉ mục (`@@index`) trên các cột hay lọc: `books(category, status)`, `readers(status)`, `loans(readerId, status, loanDate)`, `fines(readerId, status)`, `reservations(bookCode, status)`, `notifications(isRead)` và `audit_logs(createdAt)`.

## 3. Hệ quả

Các cập nhật nhiều bảng giữ được tính nguyên tử (thành công toàn bộ hoặc rollback khi lỗi), cho phép trả lẻ từng cuốn sách và hỗ trợ truy vấn lọc nhanh hơn. Khi khôi phục dữ liệu từ file JSON, hệ thống phải `upsert` theo đúng thứ tự phụ thuộc khóa ngoại (`suppliers`, `books`, `readers`, `loans`, `loanItems`, `fines`, `reservations`).
