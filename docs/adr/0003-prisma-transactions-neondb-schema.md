# ADR-0003: Chuẩn Hóa 10 Bảng NeonDB (3NF) & Giao Dịch Nguyên Tử `$transaction`

- **Trạng thái**: Accepted
- **Ngày**: 2026-12-15

## 1. Bối cảnh (Context)

Một phiếu mượn có thể chứa nhiều cuốn sách và sinh viên có nhu cầu **trả từng cuốn riêng lẻ** ở các thời điểm khác nhau. Đồng thời các thao tác như lập phiếu mượn, trả sách + tự sinh tiền phạt, chuyển đặt trước thành phiếu mượn (`fulfill`), đăng ký sinh viên (`User` + `Reader`), và khôi phục dữ liệu (`Restore`) đều cập nhật nhiều bảng cùng lúc. Nếu cập nhật rời rạc, lỗi giữa chừng sẽ gây lệch trạng thái sách (`BORROWED` nhưng không có phiếu) hoặc mất dữ liệu.

## 2. Quyết định (Decision)

1. **Chuẩn hóa bảng nối `loan_items`**: Tách quan hệ N–N giữa `loans` và `books` thành thực thể `LoanItem` có khóa duy nhất `@@unique([loanId, bookCode])` và cột `returnedAt: DateTime?` để theo dõi chính xác trạng thái trả của từng cuốn.
2. **Bảo toàn toàn vẹn tham chiếu (Referential Integrity)**:
   - `onDelete: Restrict` cho `Loan → Reader`, `LoanItem → Book`, `Fine → Reader` nhằm ngăn xóa lịch sử lưu thông/tài chính.
   - `onDelete: SetNull` cho `Book → Supplier`, `User → Reader`, `AuditLog → User` để giữ dữ liệu báo cáo khi gỡ bỏ thực thể phụ.
3. **Bắt buộc `prisma.$transaction`** cho mọi thao tác đa bước: `LoansService.create`, `LoansService.update`, `LoansService.returnItems`, `ReservationsService.fulfill`, `AuthService.registerStudent`, `UsersService.create/update/toggleStatus`, và `SystemBackupService.restoreBackup`.
4. **Chỉ mục có chủ đích (`@@index`)**: Gắn chỉ mục trên `books(category, status)`, `readers(status)`, `loans(readerId, status, loanDate)`, `fines(readerId, status)`, `reservations(bookCode, status)`, `notifications(isRead)`, `audit_logs(createdAt)`.

## 3. Hệ quả (Consequences)

- **Ưu điểm**: Đảm bảo tính chất ACID (All-or-Nothing) trên NeonDB PostgreSQL, hỗ trợ trả từng cuốn sạch sẽ và tối ưu truy vấn lọc/báo cáo.
- **Đánh đổi**: Mọi thay đổi schema cần giữ tính mở rộng cộng thêm (additive columns/enums) để triển khai không gián đoạn trên NeonDB production.
