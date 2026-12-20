# Sơ đồ Tuần tự (UML Sequence Diagrams): Hệ thống Quản lý Thư viện Trường Tiểu học & THCS

> [!NOTE]
> Tài liệu thuộc Giai đoạn 3 (Object-Oriented Design) cho định hướng thiết kế lại **School Library Management System** (Trường Tiểu học & Trung học cơ sở), đồng bộ với [Phân tích Yêu cầu & Use Case](../requirements/requirements-and-use-cases.md).
> Tất cả các sơ đồ tuần tự dưới đây mô tả **kiến trúc phân lớp hướng đối tượng mục tiêu (Target OOP Layered Architecture)**: `Controller -> Application Service -> Domain Entity / Strategy -> Repository Interface / Prisma Transaction Adapter -> EventBus`, tách biệt hoàn toàn logic nghiệp vụ và Domain Entity khỏi `@prisma/client`.

## Quy ước chung trong Sơ đồ Tuần tự

- **4 Actors**: `Administrator`, `Librarian`, `Teacher`, `Student` (phân cấp Tiểu học khối 1-5 và THCS khối 6-9).
- **3 Vòng đời trạng thái tách biệt**:
  - `BorrowRequestStatus`: `Pending`, `Approved`, `Rejected`, `Cancelled`.
  - `BorrowTransactionStatus`: `Borrowed`, `Returned`, `Overdue`, `Lost`.
  - `BookCopyStatus`: `Available`, `Reserved`, `Borrowed`, `Damaged`, `Lost`.
- **Ranh giới giao dịch & bất biến**: Mọi thao tác chuyển trạng thái chéo thực thể (`UC-09`, `UC-10`, `UC-11`) đều chạy trong `UnitOfWork (Transaction)`, còn tác vụ phụ trợ (`Notification` ở `UC-15` và `AuditLog` ở `BR-10`) được phát bất đồng bộ qua `EventEmitter` sau khi commit thành công.

---

## 1. Sequence 1 (`UC-01`): Đăng nhập & Xác thực RBAC

- **Các đối tượng tham gia**: `NguoiDung (Actor)`, `WebApp`, `AuthController`, `AuthService`, `UserRepository`, `UserEntity`, `JwtService`.
- **Điều kiện tiên quyết**: Tài khoản đã được `Administrator` khởi tạo trong hệ thống (`UC-02`); người dùng nhập thông tin đăng nhập trên giao diện `WebApp`.
- **Bất biến & nhánh ngoại lệ (`alt`)**: Chỉ tài khoản có trạng thái `ACTIVE` mới được phép đăng nhập (`BR-01`); nhánh `alt` tách biệt trường hợp sai thông tin xác thực (`401 Unauthorized`), tài khoản bị khóa/ngừng hoạt động `LOCKED` hoặc `INACTIVE` (`403 Forbidden`), và đăng nhập thành công `200 OK` kèm JWT + thông tin vai trò để điều hướng đúng giao diện (`Administrator`, `Librarian`, `Teacher`, `Student`).

```mermaid
sequenceDiagram
    autonumber
    actor NguoiDung as NguoiDung (Actor)
    participant WebApp
    participant AuthController
    participant AuthService
    participant UserRepository
    participant UserEntity
    participant JwtService

    NguoiDung->>WebApp: Nhap email/tai khoan va mat khau
    WebApp->>AuthController: POST /api/auth/login (LoginDto)
    AuthController->>AuthService: login(loginDto)
    AuthService->>UserRepository: findByIdentifierWithRbac(email)
    UserRepository-->>AuthService: UserEntity hoac null
    alt Khong tim thay tai khoan
        AuthService-->>AuthController: Throw UnauthorizedException
        AuthController-->>WebApp: 401 Unauthorized (Thong tin dang nhap khong dung)
        WebApp-->>NguoiDung: Hien thi thong bao loi dang nhap
    else Tim thay UserEntity
        AuthService->>UserEntity: verifyPassword(rawPassword)
        UserEntity-->>AuthService: isPasswordValid (boolean)
        alt Sai mat khau
            AuthService-->>AuthController: Throw UnauthorizedException
            AuthController-->>WebApp: 401 Unauthorized (Thong tin dang nhap khong dung)
            WebApp-->>NguoiDung: Hien thi thong bao loi dang nhap
        else Mat khau hop le
            AuthService->>UserEntity: isActive() [BR-01]
            UserEntity-->>AuthService: boolean (ACTIVE vs LOCKED / INACTIVE)
            alt Tai khoan LOCKED hoac INACTIVE [BR-01]
                AuthService-->>AuthController: Throw AccountInactiveException
                AuthController-->>WebApp: 403 Forbidden (Tai khoan bi khoa hoac ngung hoat dong)
                WebApp-->>NguoiDung: Hien thi canh bao trang thai tai khoan
            else Tai khoan ACTIVE
                AuthService->>UserEntity: getRolesAndPermissions()
                UserEntity-->>AuthService: roles[], permissions[]
                AuthService->>JwtService: signAccessToken(userId, roles, permissions)
                JwtService-->>AuthService: accessToken
                AuthService-->>AuthController: AuthResult(accessToken, profile, roles, permissions)
                AuthController-->>WebApp: 200 OK (JWT + vai tro + danh sach quyen)
                WebApp-->>NguoiDung: Luu JWT va dieu huong giao dien theo Role (Administrator / Librarian / Teacher / Student)
            end
        end
    end
```

---

## 2. Sequence 2 (`UC-07`): Tra cứu Sách & Xem Bản sao Khả dụng

- **Các đối tượng tham gia**: `DocGia (Student/Teacher)`, `CatalogUI`, `CatalogController`, `PermissionGuard`, `CatalogService`, `BookCatalogRepository`, `BookCopyRepository`.
- **Điều kiện tiên quyết**: `Student` hoặc `Teacher` đã đăng nhập hợp lệ với JWT còn hiệu lực và vai trò được cấp quyền `catalog:read`.
- **Bất biến & nhánh ngoại lệ (`alt`/`opt`)**: Lọc đầu sách theo từ khóa, tác giả, thể loại, độ tuổi/khối lớp khuyến nghị; truy vấn tổng hợp `availableCopyCount` (`BookCopy.status == Available`) theo từng `Book` mà không làm lộ bản ghi tình trạng bảo trì/hư hỏng nội bộ của `BookCopy` (`FR-03.2`, `BR-09`); nhánh `alt` chặn truy cập khi thiếu quyền (`403 Forbidden`).

```mermaid
sequenceDiagram
    autonumber
    actor DocGia as DocGia (Student / Teacher)
    participant CatalogUI
    participant CatalogController
    participant PermissionGuard
    participant CatalogService
    participant BookCatalogRepository
    participant BookCopyRepository

    DocGia->>CatalogUI: Nhap tu khoa va bo loc (tac gia, the loai, khoi lop / do tuoi)
    CatalogUI->>CatalogController: GET /api/catalog/books?keyword&authorId&categoryId&gradeLevel
    CatalogController->>PermissionGuard: canActivate(context, Permission.CATALOG_READ)
    alt Thieu quyen catalog:read [BR-09]
        PermissionGuard-->>CatalogController: Throw ForbiddenException
        CatalogController-->>CatalogUI: 403 Forbidden
        CatalogUI-->>DocGia: Hien thi thong bao khong co quyen truy cap
    else Hop le (Teacher / Student)
        PermissionGuard-->>CatalogController: true
        CatalogController->>CatalogService: searchCatalog(CatalogFilterDto)
        CatalogService->>BookCatalogRepository: findPaginatedBooks(keyword, authorId, categoryId, gradeLevel)
        BookCatalogRepository-->>CatalogService: books[], total
        opt Danh sach books khong rong
            CatalogService->>BookCopyRepository: countAvailableCopiesByBookIds(bookIds)
            BookCopyRepository-->>CatalogService: Map(bookId -> availableCopyCount)
        end
        CatalogService->>CatalogService: Anh xa sang CatalogBookDto (chi gom thong tin dau sach va availableCopyCount, loai bo ban ghi bao tri noi bo)
        CatalogService-->>CatalogController: PaginatedCatalogDto(items, total)
        CatalogController-->>CatalogUI: 200 OK (Danh sach dau sach va so ban sao Available)
        CatalogUI-->>DocGia: Hien thi ket qua tra cuu (phu hop giao dien Tieu hoc / THCS / Giao vien)
    end
```

---

## 3. Sequence 3 (`UC-08`): Gửi Yêu cầu Mượn sách (`BorrowRequest`)

- **Các đối tượng tham gia**: `DocGia (Teacher/Student)`, `PortalUI`, `BorrowRequestController`, `BorrowRequestService`, `BorrowerProfileRepository`, `PolicyRepository`, `BorrowPolicyStrategy`, `BookCopyRepository`, `BorrowRequestRepository`, `BorrowRequestEntity`.
- **Điều kiện tiên quyết**: `Teacher` hoặc `Student` đã đăng nhập với quyền `borrow-request:create` và chọn tối thiểu 1 đầu sách cần mượn từ danh mục (`UC-07`).
- **Bất biến & nhánh ngoại lệ (`alt`)**: Xác minh tài khoản `ACTIVE` (`BR-01`), hồ sơ lớp thuộc niên khóa đang hoạt động hoặc thẻ giáo viên hợp lệ (`BR-02`), hạn mức động đọc từ `LibraryPolicy` (`BR-08`) tính trên tổng số sách đang giữ ở `BorrowTransaction` cộng các `BorrowRequest` trạng thái `Pending`/`Approved`, và đảm bảo mỗi đầu sách yêu cầu còn ít nhất 1 `BookCopy` trạng thái `Available`; nhánh `alt` từ chối (`403`/`400`/`409`) khi vi phạm quy tắc hoặc tạo `BorrowRequest(Pending)` (`201 Created`).

```mermaid
sequenceDiagram
    autonumber
    actor DocGia as DocGia (Teacher / Student)
    participant PortalUI
    participant BorrowRequestController
    participant BorrowRequestService
    participant BorrowerProfileRepository
    participant PolicyRepository
    participant BorrowPolicyStrategy
    participant BookCopyRepository
    participant BorrowRequestRepository
    participant BorrowRequestEntity

    DocGia->>PortalUI: Chon cac dau sach can muon va bam Gui yeu cau
    PortalUI->>BorrowRequestController: POST /api/borrow-requests (CreateBorrowRequestDto)
    BorrowRequestController->>BorrowRequestService: createBorrowRequest(userId, dto)
    BorrowRequestService->>BorrowerProfileRepository: findProfileWithActiveUsage(userId)
    BorrowerProfileRepository-->>BorrowRequestService: BorrowerProfile (userStatus, academicStatus, activeLoansCount, openRequestsCount)
    alt Tai khoan khong ACTIVE [BR-01] hoac ho so lop/nam hoc/the khong hop le [BR-02]
        BorrowRequestService-->>BorrowRequestController: Throw BorrowerIneligibleException
        BorrowRequestController-->>PortalUI: 403 Forbidden (Tai khoan hoac ho so ban doc khong hop le)
        PortalUI-->>DocGia: Thong bao khong du dieu kien gui yeu cau
    else Ho so ban doc hop le
        BorrowRequestService->>PolicyRepository: findByTargetGroup(profile.targetGroup) [BR-08]
        PolicyRepository-->>BorrowRequestService: LibraryPolicy (maxConcurrentBooks, defaultLoanDays, maxRenewals, holdDays)
        BorrowRequestService->>BorrowPolicyStrategy: validateQuota(profile.activeLoansCount, profile.openRequestsCount, requestedCount, policy)
        BorrowPolicyStrategy-->>BorrowRequestService: QuotaValidationResult
        alt Vuot han muc giu sach toi da [BR-08]
            BorrowRequestService-->>BorrowRequestController: Throw QuotaExceededException
            BorrowRequestController-->>PortalUI: 400 Bad Request (Vuot han muc muon toi da theo chinh sach)
            PortalUI-->>DocGia: Thong bao da dat gioi han so sach duoc muon
        else Han muc hop le
            BorrowRequestService->>BookCopyRepository: countAvailableByBookIds(requestedBookIds)
            BookCopyRepository-->>BorrowRequestService: Map(bookId -> availableCount)
            alt Co dau sach khong con ban sao Available
                BorrowRequestService-->>BorrowRequestController: Throw InsufficientAvailableCopiesException
                BorrowRequestController-->>PortalUI: 409 Conflict (Dau sach tam het ban sao kha dung)
                PortalUI-->>DocGia: Thong bao dau sach hien khong con ban sao san sang
            else Moi dau sach deu con it nhat 1 BookCopy Available
                BorrowRequestService->>BorrowRequestEntity: createPending(profile.id, requestedBookIds)
                BorrowRequestEntity-->>BorrowRequestService: BorrowRequestEntity (status = Pending)
                BorrowRequestService->>BorrowRequestRepository: save(borrowRequestEntity)
                BorrowRequestRepository-->>BorrowRequestService: Saved BorrowRequestEntity
                BorrowRequestService-->>BorrowRequestController: BorrowRequestDto
                BorrowRequestController-->>PortalUI: 201 Created (BorrowRequest Pending)
                PortalUI-->>DocGia: Hien thi xac nhan da gui yeu cau muon sach
            end
        end
    end
```

---

## 4. Sequence 4 (`UC-09`): Thủ thư Duyệt / Từ chối Yêu cầu Mượn

- **Các đối tượng tham gia**: `ThuThu (Librarian)`, `LibrarianUI`, `BorrowRequestController`, `BorrowRequestService`, `UnitOfWork (Transaction)`, `BorrowRequestRepository`, `BookCopyRepository`, `BorrowRequestEntity`, `BookCopyEntity`, `EventEmitter`.
- **Điều kiện tiên quyết**: `Librarian` đã xác thực và có quyền `borrow-request:review` (`BR-09`); tồn tại `BorrowRequest` cần xử lý.
- **Bất biến & nhánh ngoại lệ (`alt`/`par`)**: Thực thi bên trong `UnitOfWork (Transaction)` để khóa và xác minh yêu cầu vẫn đang `Pending` (`409 Conflict` nếu đã xử lý hoặc hủy). Nhánh `Duyệt` chọn bản sao `Available`, gọi `BookCopyEntity.reserve()` (`Available` sang `Reserved`) và `BorrowRequestEntity.approve()` (`Pending` sang `Approved`), lưu cả hai rồi phát `RequestReviewedEvent(APPROVED)`; nhánh `Từ chối` gọi `BorrowRequestEntity.reject(reason)` (`Pending` sang `Rejected`) rồi phát `RequestReviewedEvent(REJECTED)` tới `Notification` (`UC-15`) và `AuditLog` (`BR-10`).

```mermaid
sequenceDiagram
    autonumber
    actor ThuThu as ThuThu (Librarian)
    participant LibrarianUI
    participant BorrowRequestController
    participant BorrowRequestService
    participant UnitOfWork as UnitOfWork (Transaction)
    participant BorrowRequestRepository
    participant BookCopyRepository
    participant BorrowRequestEntity
    participant BookCopyEntity
    participant EventEmitter

    ThuThu->>LibrarianUI: Chon Duyet hoac Tu choi BorrowRequest (nhap ly do neu tu choi)
    LibrarianUI->>BorrowRequestController: PATCH /api/borrow-requests/:id/review [Permission('borrow-request:review')]
    BorrowRequestController->>BorrowRequestService: reviewRequest(requestId, librarianId, reviewDto)
    BorrowRequestService->>UnitOfWork: execute(transactionCallback)
    UnitOfWork->>BorrowRequestRepository: findByIdForUpdate(requestId, tx)
    BorrowRequestRepository-->>UnitOfWork: BorrowRequestEntity
    alt Yeu cau khong con o trang thai Pending
        UnitOfWork-->>BorrowRequestService: Rollback + Throw InvalidStateTransitionException
        BorrowRequestService-->>BorrowRequestController: Error
        BorrowRequestController-->>LibrarianUI: 409 Conflict (Yeu cau da duoc xu ly hoac da bi huy)
        LibrarianUI-->>ThuThu: Hien thi thong bao xung dot trang thai
    else Duyet yeu cau (APPROVE)
        loop Voi tung dau sach trong BorrowRequest
            UnitOfWork->>BookCopyRepository: findFirstAvailableForUpdate(bookId, tx)
            BookCopyRepository-->>UnitOfWork: BookCopyEntity hoac null
        end
        alt Khong du ban sao Available tai thoi diem khoa
            UnitOfWork-->>BorrowRequestService: Rollback + Throw InsufficientAvailableCopiesException
            BorrowRequestService-->>BorrowRequestController: Error
            BorrowRequestController-->>LibrarianUI: 409 Conflict (Khong con du ban sao kha dung de giu cho)
            LibrarianUI-->>ThuThu: Hien thi thong bao het ban sao kha dung
        else Du ban sao Available
            loop Voi tung BookCopyEntity da chon
                UnitOfWork->>BookCopyEntity: reserve(requestId)
                BookCopyEntity-->>UnitOfWork: status = Reserved
                UnitOfWork->>BookCopyRepository: save(bookCopyEntity, tx)
            end
            UnitOfWork->>BorrowRequestEntity: approve(librarianId, reservedCopyIds)
            BorrowRequestEntity-->>UnitOfWork: status = Approved
            UnitOfWork->>BorrowRequestRepository: save(borrowRequestEntity, tx)
            UnitOfWork-->>BorrowRequestService: Commit DB Transaction
            BorrowRequestService->>EventEmitter: emit(RequestReviewedEvent(APPROVED))
            par Async EventBus Handlers
                EventEmitter-->>EventEmitter: NotificationListener -> Gui thong bao duyet den nhan sach (UC-15)
            and
                EventEmitter-->>EventEmitter: AuditLogListener -> Ghi AuditLog duyet yeu cau (BR-10)
            end
            BorrowRequestService-->>BorrowRequestController: 200 OK (BorrowRequest Approved)
            BorrowRequestController-->>LibrarianUI: Cap nhat danh sach yeu cau da duyet
            LibrarianUI-->>ThuThu: Hien thi xac nhan da duyet va giu ban sao
        end
    else Tu choi yeu cau (REJECT)
        UnitOfWork->>BorrowRequestEntity: reject(librarianId, reason)
        BorrowRequestEntity-->>UnitOfWork: status = Rejected
        UnitOfWork->>BorrowRequestRepository: save(borrowRequestEntity, tx)
        UnitOfWork-->>BorrowRequestService: Commit DB Transaction
        BorrowRequestService->>EventEmitter: emit(RequestReviewedEvent(REJECTED, reason))
        par Async EventBus Handlers
            EventEmitter-->>EventEmitter: NotificationListener -> Gui thong bao tu choi kem ly do (UC-15)
        and
            EventEmitter-->>EventEmitter: AuditLogListener -> Ghi AuditLog tu choi yeu cau (BR-10)
        end
        BorrowRequestService-->>BorrowRequestController: 200 OK (BorrowRequest Rejected)
        BorrowRequestController-->>LibrarianUI: Cap nhat trang thai yeu cau bi tu choi
        LibrarianUI-->>ThuThu: Hien thi xac nhan da tu choi yeu cau
    end
```

---

## 5. Sequence 5 (`UC-10`): Giao sách (`Checkout`)

- **Các đối tượng tham gia**: `ThuThu (Librarian)`, `CirculationUI`, `CirculationController`, `CirculationService`, `UnitOfWork (Transaction)`, `BorrowerProfileRepository`, `BookCopyRepository`, `BorrowTransactionRepository`, `BookCopyEntity`, `BorrowTransactionEntity`, `EventEmitter`.
- **Điều kiện tiên quyết**: `Librarian` đã xác thực với quyền `circulation:checkout`; bạn đọc đến quầy nhận sách từ `BorrowRequest` đã `Approved` hoặc mượn trực tiếp với mã bản sao vật lý (`copyCode`).
- **Bất biến & nhánh ngoại lệ (`alt`/`opt`/`par`)**: Thực hiện toàn bộ trong Database Transaction nguyên tử để đảm bảo `BR-03` và `BR-04` (khóa `BookCopy`, kiểm tra trạng thái phải là `Available` hoặc `Reserved` cho đúng người mượn/yêu cầu, từ chối `409 Conflict` nếu đang `Borrowed`/`Damaged`/`Lost`). Xác minh điều kiện bạn đọc (`BR-01`, `BR-02`), hạn mức (`BR-08`) và đọc `loanDays` từ `LibraryPolicy`, thực thi `BookCopyEntity.checkout()`, tạo `BorrowTransaction(Borrowed)` kèm `BorrowItem`, cập nhật `BorrowRequest` liên kết nếu có, commit rồi phát `LoanCheckedOutEvent` tới `Notification` (`UC-15`) và `AuditLog` (`BR-10`).

```mermaid
sequenceDiagram
    autonumber
    actor ThuThu as ThuThu (Librarian)
    participant CirculationUI
    participant CirculationController
    participant CirculationService
    participant UnitOfWork as UnitOfWork (Transaction)
    participant BorrowerProfileRepository
    participant BookCopyRepository
    participant BorrowTransactionRepository
    participant BookCopyEntity
    participant BorrowTransactionEntity
    participant EventEmitter

    ThuThu->>CirculationUI: Nhap thong tin ban doc (hoac BorrowRequest) va danh sach copyCode can giao
    CirculationUI->>CirculationController: POST /api/circulation/checkout [Permission('circulation:checkout')]
    CirculationController->>CirculationService: checkout(librarianId, checkoutDto)
    CirculationService->>UnitOfWork: execute(transactionCallback)
    UnitOfWork->>BorrowerProfileRepository: findActiveProfileWithPolicy(borrowerId, tx)
    BorrowerProfileRepository-->>UnitOfWork: BorrowerProfile + LibraryPolicy(maxConcurrentBooks, loanDays)
    UnitOfWork->>BorrowTransactionRepository: countActiveBorrowedItems(borrowerId, tx)
    BorrowTransactionRepository-->>UnitOfWork: activeBorrowedCount
    alt Tai khoan/ho so khong hop le [BR-01, BR-02] hoac vuot han muc [BR-08]
        UnitOfWork-->>CirculationService: Rollback + Throw PolicyViolationException
        CirculationService-->>CirculationController: Error
        CirculationController-->>CirculationUI: 400 / 403 (Ban doc khong du dieu kien hoac vuot han muc)
        CirculationUI-->>ThuThu: Hien thi thong bao tu choi giao sach
    else Ban doc va han muc hop le
        UnitOfWork->>BookCopyRepository: findByCopyCodesForUpdate(copyCodes, tx)
        BookCopyRepository-->>UnitOfWork: BookCopyEntity[] (locked)
        UnitOfWork->>BookCopyEntity: validateForCheckout(borrowerId, borrowRequestId) [BR-03, BR-04]
        alt Ban sao dang Borrowed / Damaged / Lost hoac Reserved cho nguoi khac [BR-03, BR-04]
            BookCopyEntity-->>UnitOfWork: Throw CopyConflictException
            UnitOfWork-->>CirculationService: Rollback
            CirculationService-->>CirculationController: 409 Conflict (Ban sao khong kha dung de giao)
            CirculationController-->>CirculationUI: Hien thi loi xung dot ban sao
            CirculationUI-->>ThuThu: Thong bao ban sao da bi muon, hong hoac giu cho nguoi khac
        else Tat ca ban sao hop le (Available hoac Reserved cho dung yeu cau)
            loop Voi tung BookCopyEntity
                UnitOfWork->>BookCopyEntity: checkout()
                BookCopyEntity-->>UnitOfWork: status = Borrowed
                UnitOfWork->>BookCopyRepository: save(bookCopyEntity, tx)
            end
            UnitOfWork->>BorrowTransactionEntity: createBorrowed(borrowerId, librarianId, copyIds, policy.loanDays)
            BorrowTransactionEntity-->>UnitOfWork: BorrowTransaction(status = Borrowed, BorrowItem[])
            UnitOfWork->>BorrowTransactionRepository: save(borrowTransactionEntity, tx)
            opt Co BorrowRequest lien ket
                UnitOfWork->>UnitOfWork: Cap nhat trang thai da giao cho BorrowRequest lien ket
            end
            UnitOfWork-->>CirculationService: Commit DB Transaction
            CirculationService->>EventEmitter: emit(LoanCheckedOutEvent(transactionId, borrowerId, dueDate))
            par Async EventBus Handlers
                EventEmitter-->>EventEmitter: NotificationListener -> Gui thong bao xac nhan giao sach (UC-15)
            and
                EventEmitter-->>EventEmitter: AuditLogListener -> Luu vet giao sach vao AuditLog (BR-10)
            end
            CirculationService-->>CirculationController: BorrowTransactionDto
            CirculationController-->>CirculationUI: 201 Created (Phieu giao sach Borrowed)
            CirculationUI-->>ThuThu: Hien thi phieu giao sach thanh cong
        end
    end
```

---

## 6. Sequence 6 (`UC-11`): Xác nhận Trả sách & Xử lý Hư hỏng / Mất

- **Các đối tượng tham gia**: `ThuThu (Librarian)`, `CirculationUI`, `CirculationController`, `CirculationService`, `UnitOfWork (Transaction)`, `BorrowTransactionRepository`, `BookCopyRepository`, `BorrowTransactionEntity`, `BookCopyEntity`, `EventEmitter`.
- **Điều kiện tiên quyết**: `Librarian` có quyền `circulation:return`; tồn tại `BorrowTransaction` ở trạng thái `Borrowed` hoặc `Overdue` chứa các `BorrowItem` chưa được ghi nhận trả.
- **Bất biến & nhánh ngoại lệ (`alt`/`par`)**: Tuân thủ `BR-05` (chặn trả trùng nếu `BorrowItem` đã trả trước đó) và `BR-07` (đồng bộ trạng thái `BookCopy`: trả bình thường chuyển về `Available`, hư hỏng chuyển `Damaged` kèm ghi chú/vi phạm, báo mất chuyển `Lost` và cập nhật giao dịch sang `Lost` nếu không thu hồi được). Khi toàn bộ bản sao không mất đã trả (hoặc chốt mất), cập nhật `BorrowTransaction` sang `Returned` (hoặc `Lost`), commit và phát `LoanReturnedEvent` tới `Notification` (`UC-15`) và `AuditLog` (`BR-10`).

```mermaid
sequenceDiagram
    autonumber
    actor ThuThu as ThuThu (Librarian)
    participant CirculationUI
    participant CirculationController
    participant CirculationService
    participant UnitOfWork as UnitOfWork (Transaction)
    participant BorrowTransactionRepository
    participant BookCopyRepository
    participant BorrowTransactionEntity
    participant BookCopyEntity
    participant EventEmitter

    ThuThu->>CirculationUI: Nhap ma phieu / copyCode va chon ket qua (Tra binh thuong / Hu hong / Bao mat)
    CirculationUI->>CirculationController: POST /api/circulation/transactions/:id/return [Permission('circulation:return')]
    CirculationController->>CirculationService: returnItems(transactionId, librarianId, returnDto)
    CirculationService->>UnitOfWork: execute(transactionCallback)
    UnitOfWork->>BorrowTransactionRepository: findByIdWithItemsForUpdate(transactionId, tx)
    BorrowTransactionRepository-->>UnitOfWork: BorrowTransactionEntity
    UnitOfWork->>BorrowTransactionEntity: assertItemsNotYetReturned(targetCopyIds) [BR-05]
    alt Ton tai BorrowItem da duoc tra truoc do [BR-05]
        BorrowTransactionEntity-->>UnitOfWork: Throw DuplicateReturnException
        UnitOfWork-->>CirculationService: Rollback
        CirculationService-->>CirculationController: 409 Conflict (Ban sao da duoc xac nhan tra truoc do)
        CirculationController-->>CirculationUI: Hien thi loi tra trung
        CirculationUI-->>ThuThu: Thong bao ban sao nay da hoan tat tra
    else Tat ca BorrowItem hop le de xu ly tra
        UnitOfWork->>BookCopyRepository: findByIdsForUpdate(targetCopyIds, tx)
        BookCopyRepository-->>UnitOfWork: BookCopyEntity[] (locked)
        alt Tra binh thuong [BR-07]
            UnitOfWork->>BookCopyEntity: markReturnedGood()
            BookCopyEntity-->>UnitOfWork: status = Available
            UnitOfWork->>BorrowTransactionEntity: recordItemReturn(copyId, returnedAt)
        else Tra hu hong [BR-07]
            UnitOfWork->>BookCopyEntity: markDamaged(note)
            BookCopyEntity-->>UnitOfWork: status = Damaged, physicalCondition = DAMAGED
            UnitOfWork->>BorrowTransactionEntity: recordItemDamaged(copyId, returnedAt, note)
        else Bao mat [BR-07]
            UnitOfWork->>BookCopyEntity: markLost()
            BookCopyEntity-->>UnitOfWork: status = Lost, physicalCondition = LOST
            UnitOfWork->>BorrowTransactionEntity: recordItemLost(copyId, note)
        end
        UnitOfWork->>BookCopyRepository: saveAll(bookCopyEntities, tx)
        UnitOfWork->>BorrowTransactionEntity: resolveTransactionStatus()
        BorrowTransactionEntity-->>UnitOfWork: status = Returned (hoac Lost / Borrowed / Overdue neu tra le)
        UnitOfWork->>BorrowTransactionRepository: save(borrowTransactionEntity, tx)
        UnitOfWork-->>CirculationService: Commit DB Transaction
        CirculationService->>EventEmitter: emit(LoanReturnedEvent(transactionId, status, incidentReport))
        par Async EventBus Handlers
            EventEmitter-->>EventEmitter: NotificationListener -> Gui thong bao xac nhan tra sach / xu ly vi pham (UC-15)
        and
            EventEmitter-->>EventEmitter: AuditLogListener -> Luu vet tra sach, hu hong hoac mat (BR-10)
        end
        CirculationService-->>CirculationController: ReturnResultDto
        CirculationController-->>CirculationUI: 200 OK (Ket qua xac nhan tra sach)
        CirculationUI-->>ThuThu: Hien thi trang thai moi cua giao dich va ban sao
    end
```

---

## 7. Sequence 7 (`UC-12`): Gửi Yêu cầu & Thủ thư Duyệt Gia hạn Sách

- **Các đối tượng tham gia**: `DocGia (Student/Teacher)`, `ThuThu (Librarian)`, `LibraryUI`, `CirculationController`, `CirculationService`, `PolicyRepository`, `BorrowTransactionRepository`, `BorrowRequestRepository`, `BorrowTransactionEntity`, `EventEmitter`.
- **Điều kiện tiên quyết**: Giao dịch đang tồn tại và thuộc quyền của người mượn (`circulation:renew`) hoặc được Thủ thư xử lý (`circulation:renew-review`).
- **Bất biến & nhánh ngoại lệ (`alt`/`par`)**: Quy trình tách làm 2 bước (đã chốt nghiệp vụ): (A) Học sinh/Giáo viên gửi đề nghị gia hạn (`renewalRequestStatus = PENDING`), hệ thống phát thông báo tới Thủ thư; (B) Thủ thư kiểm tra `BR-06` (`Borrowed`, `renewCount < policy.maxRenewals`, không có `BorrowRequest Approved` đang chờ giữ sách) để duyệt (`APPROVED`, cộng `dueDate` và tăng `renewCount`) hoặc từ chối (`REJECTED`) kèm thông báo & `AuditLog`.

```mermaid
sequenceDiagram
    autonumber
    actor DocGia as DocGia (Student / Teacher)
    actor ThuThu as ThuThu (Librarian)
    participant LibraryUI
    participant CirculationController
    participant CirculationService
    participant PolicyRepository
    participant BorrowTransactionRepository
    participant BorrowRequestRepository
    participant BorrowTransactionEntity
    participant EventEmitter

    Note over DocGia,EventEmitter: Buoc A: Hoc sinh / Giao vien gui yeu cau gia han
    DocGia->>LibraryUI: Chon giao dich dang muon va gui yeu cau gia han
    LibraryUI->>CirculationController: POST /api/circulation/transactions/:id/renewal-request
    CirculationController->>CirculationService: requestRenewal(transactionId, requesterId)
    CirculationService->>BorrowTransactionRepository: findByIdWithBorrowerAndItems(transactionId)
    BorrowTransactionRepository-->>CirculationService: BorrowTransactionEntity
    CirculationService->>BorrowTransactionEntity: requestRenewal(requesterId) [BR-06]
    alt Khong phai chu giao dich, da ket thuc hoac dang co yeu cau PENDING
        BorrowTransactionEntity-->>CirculationService: Throw RenewalRequestRejectedException
        CirculationService-->>CirculationController: 409 / 403 Error
        CirculationController-->>LibraryUI: Hien thi ly do khong the gui yeu cau
    else Hop le
        BorrowTransactionEntity-->>CirculationService: renewalRequestStatus = PENDING
        CirculationService->>BorrowTransactionRepository: save(borrowTransactionEntity)
        CirculationService->>EventEmitter: emit(RenewalRequestedEvent)
        CirculationService-->>CirculationController: 200 OK (PENDING)
        CirculationController-->>LibraryUI: Hien thi trang thai Cho thu thu duyet
    end

    Note over DocGia,EventEmitter: Buoc B: Thu thu duyet hoac tu choi yeu cau gia han
    ThuThu->>LibraryUI: Xem danh sach yeu cau gia han va chon Duyet / Tu choi
    LibraryUI->>CirculationController: PATCH /api/circulation/transactions/:id/renewal-review
    CirculationController->>CirculationService: reviewRenewal(transactionId, librarianId, approve, reason)
    CirculationService->>BorrowTransactionRepository: findByIdWithBorrowerAndItems(transactionId)
    BorrowTransactionRepository-->>CirculationService: BorrowTransactionEntity
    CirculationService->>PolicyRepository: findByTargetGroup(transaction.borrowerGroup) [BR-08]
    PolicyRepository-->>CirculationService: LibraryPolicy
    CirculationService->>BorrowRequestRepository: hasApprovedRequestWaitingForBooks(transaction.bookIds)
    BorrowRequestRepository-->>CirculationService: hasApprovedWaitingRequest (boolean)
    alt Tu choi gia han (REJECT)
        CirculationService->>BorrowTransactionEntity: rejectRenewal(librarianId, reason)
        BorrowTransactionEntity-->>CirculationService: renewalRequestStatus = REJECTED
    else Duyet gia han (APPROVE)
        CirculationService->>BorrowTransactionEntity: approveRenewal(librarianId, policy, hasApprovedWaitingRequest) [BR-06]
        alt Het luot gia han, qua han bi chan, hoac co nguoi dang cho giu sach
            BorrowTransactionEntity-->>CirculationService: Throw RenewalRejectedException
            CirculationService-->>CirculationController: 409 Conflict
        else Du dieu kien gia han
            BorrowTransactionEntity-->>CirculationService: Cap nhat dueDate moi, renewCount + 1, APPROVED
        end
    end
    CirculationService->>BorrowTransactionRepository: save(borrowTransactionEntity)
    CirculationService->>EventEmitter: emit(RenewalReviewedEvent)
    par Async EventBus Handlers
        EventEmitter-->>EventEmitter: NotificationListener -> Thong bao ket qua gia han cho DocGia (UC-15)
    and
        EventEmitter-->>EventEmitter: AuditLogListener -> Ghi AuditLog duyet/tu choi gia han (BR-10)
    end
    CirculationService-->>CirculationController: 200 OK (BorrowTransactionDto)
    CirculationController-->>LibraryUI: Cap nhat giao dien cho Thu thu
```
