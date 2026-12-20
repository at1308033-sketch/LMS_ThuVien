# Sơ đồ tuần tự (UML Sequence Diagrams) cho hệ thống quản lý thư viện THPT

> [!NOTE]
> Tài liệu thuộc giai đoạn thiết kế hướng đối tượng (OOD) cho hệ thống quản lý thư viện THPT (Khối 10-12), đồng bộ với [tài liệu phân tích yêu cầu và use case](../requirements/requirements-and-use-cases.md).
> Các sơ đồ dưới đây bám sát kiến trúc phân lớp hướng đối tượng thực tế của hệ thống (`Controller -> Application Service -> Domain Entity / Strategy -> Repository Interface / Prisma Transaction Adapter -> EventBus`), tách biệt logic nghiệp vụ và Domain Entity khỏi `@prisma/client`.

## Quy ước chung

Hệ thống gồm 4 tác nhân: `Administrator`, `Librarian`, `Teacher` và `Student` (học sinh THPT Khối 10, 11, 12). Ba vòng đời trạng thái được quản lý độc lập gồm `BorrowRequestStatus` (`Pending`, `Approved`, `Rejected`, `Cancelled`), `BorrowTransactionStatus` (`Borrowed`, `Returned`, `Overdue`, `Lost`) và `BookCopyStatus` (`Available`, `Reserved`, `Borrowed`, `Damaged`, `Lost`). Mọi thao tác chuyển trạng thái chéo thực thể (`UC-09`, `UC-10`, `UC-11`) chạy trong `UnitOfWork (Transaction)`, còn các tác vụ phụ trợ (`Notification` ở `UC-15` và `AuditLog` ở `BR-10`) được phát bất đồng bộ qua `EventEmitter` sau khi commit thành công.

## 1. Sequence 1 (`UC-01`): Đăng nhập và xác thực RBAC

Luồng đăng nhập đi qua `NguoiDung (Actor)`, `WebApp`, `AuthController`, `AuthService`, `UserRepository`, `UserEntity` và `JwtService`, áp dụng cho tài khoản đã được `Administrator` khởi tạo (`UC-02`). Chỉ tài khoản có trạng thái `ACTIVE` mới được cấp quyền đăng nhập (`BR-01`); các nhánh `alt` tách riêng trường hợp sai thông tin xác thực (`401 Unauthorized`), tài khoản bị khóa `LOCKED` hoặc `INACTIVE` (`403 Forbidden`), và đăng nhập thành công `200 OK` kèm JWT để điều hướng giao diện theo vai trò (`Administrator`, `Librarian`, `Teacher`, `Student`).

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

## 2. Sequence 2 (`UC-07`): Tra cứu sách và xem bản sao khả dụng

Khi `Student` hoặc `Teacher` đã đăng nhập với JWT hợp lệ và có quyền `catalog:read`, yêu cầu tra cứu đi qua `CatalogUI`, `CatalogController`, `PermissionGuard`, `CatalogService`, `BookCatalogRepository` và `BookCopyRepository`. Hệ thống lọc đầu sách theo từ khóa, tác giả, thể loại và khối lớp khuyến nghị, sau đó tổng hợp `availableCopyCount` (`BookCopy.status == Available`) cho từng `Book` mà không làm lộ ghi chú bảo trì hoặc hư hỏng nội bộ (`FR-03.2`, `BR-09`), đồng thời chặn `403 Forbidden` nếu thiếu quyền.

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
        CatalogUI-->>DocGia: Hien thi ket qua tra cuu (phan trang + bo loc khoi 10-12 THPT)
    end
```

## 3. Sequence 3 (`UC-08`): Gửi yêu cầu mượn sách (`BorrowRequest`)

Sau khi chọn tối thiểu 1 đầu sách từ danh mục (`UC-07`) với quyền `borrow-request:create`, yêu cầu của `Teacher` hoặc `Student` đi qua `PortalUI`, `BorrowRequestController`, `BorrowRequestService`, `BorrowerProfileRepository`, `PolicyRepository`, `BorrowPolicyStrategy`, `BookCopyRepository`, `BorrowRequestRepository` và `BorrowRequestEntity`. Hệ thống xác minh tài khoản `ACTIVE` (`BR-01`), hồ sơ lớp thuộc năm học hiện hành hoặc thẻ giáo viên hợp lệ (`BR-02`), hạn mức động từ `LibraryPolicy` (`BR-08`) tính cả số sách đang mượn ở `BorrowTransaction` lẫn các `BorrowRequest` ở trạng thái `Pending`/`Approved`, và kiểm tra mỗi đầu sách còn ít nhất 1 `BookCopy` ở trạng thái `Available`; nếu đạt sẽ tạo `BorrowRequest(Pending)` (`201 Created`), ngược lại trả về `403`, `400` hoặc `409`.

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

## 4. Sequence 4 (`UC-09`): Thủ thư duyệt hoặc từ chối yêu cầu mượn

Khi `Librarian` có quyền `borrow-request:review` (`BR-09`) xử lý một `BorrowRequest`, luồng thực thi đi qua `LibrarianUI`, `BorrowRequestController`, `BorrowRequestService`, `UnitOfWork (Transaction)`, `BorrowRequestRepository`, `BookCopyRepository`, `BorrowRequestEntity`, `BookCopyEntity` và `EventEmitter`. Toàn bộ bước kiểm tra và cập nhật chạy trong `UnitOfWork (Transaction)` để khóa yêu cầu và xác minh trạng thái `Pending` (`409 Conflict` nếu đã xử lý hoặc hủy). Nhánh `Duyệt` chọn bản sao `Available`, gọi `BookCopyEntity.reserve()` (`Available` sang `Reserved`) và `BorrowRequestEntity.approve()` (`Pending` sang `Approved`), lưu cả hai rồi phát `RequestReviewedEvent(APPROVED)`; nhánh `Từ chối` gọi `BorrowRequestEntity.reject(reason)` (`Pending` sang `Rejected`) rồi phát `RequestReviewedEvent(REJECTED)` tới `Notification` (`UC-15`) và `AuditLog` (`BR-10`).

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

## 5. Sequence 5 (`UC-10`): Giao sách (`Checkout`)

Nghiệp vụ giao sách tại quầy do `Librarian` (quyền `circulation:checkout`) thực hiện từ `BorrowRequest` đã `Approved` hoặc mượn trực tiếp qua `copyCode`, phối hợp giữa `CirculationUI`, `CirculationController`, `CirculationService`, `UnitOfWork (Transaction)`, `BorrowerProfileRepository`, `BookCopyRepository`, `BorrowTransactionRepository`, `BookCopyEntity`, `BorrowTransactionEntity` và `EventEmitter`. Database Transaction nguyên tử bảo đảm `BR-03` và `BR-04` bằng cách khóa `BookCopy` và kiểm tra trạng thái phải là `Available` hoặc `Reserved` cho đúng người mượn (`409 Conflict` nếu đang `Borrowed`/`Damaged`/`Lost`). Sau khi xác minh điều kiện bạn đọc (`BR-01`, `BR-02`), hạn mức (`BR-08`) và `loanDays` từ `LibraryPolicy`, hệ thống gọi `BookCopyEntity.checkout()`, tạo `BorrowTransaction(Borrowed)` kèm `BorrowItem`, cập nhật `BorrowRequest` liên kết nếu có, commit rồi phát `LoanCheckedOutEvent` tới `Notification` (`UC-15`) và `AuditLog` (`BR-10`).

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

## 6. Sequence 6 (`UC-11`): Xác nhận trả sách và xử lý hư hỏng hoặc mất

Khi `Librarian` có quyền `circulation:return` xử lý một `BorrowTransaction` đang `Borrowed` hoặc `Overdue`, luồng tương tác diễn ra giữa `CirculationUI`, `CirculationController`, `CirculationService`, `UnitOfWork (Transaction)`, `BorrowTransactionRepository`, `BookCopyRepository`, `BorrowTransactionEntity`, `BookCopyEntity` và `EventEmitter`. Hệ thống kiểm tra `BR-05` để chặn trả trùng các `BorrowItem` đã đóng trước đó và áp dụng `BR-07` để đồng bộ trạng thái `BookCopy`: trả bình thường chuyển về `Available`, hư hỏng chuyển `Damaged` kèm ghi nhận vi phạm, báo mất chuyển `Lost`. Khi mọi bản sao chưa mất đã được trả (hoặc chốt mất), `BorrowTransaction` chuyển sang `Returned` (hoặc `Lost`), commit rồi phát `LoanReturnedEvent` tới `Notification` (`UC-15`) và `AuditLog` (`BR-10`).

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

## 7. Sequence 7 (`UC-12`): Gửi yêu cầu và duyệt gia hạn sách

Luồng gia hạn phối hợp `DocGia (Student/Teacher)`, `ThuThu (Librarian)`, `LibraryUI`, `CirculationController`, `CirculationService`, `PolicyRepository`, `BorrowTransactionRepository`, `BorrowRequestRepository`, `BorrowTransactionEntity` và `EventEmitter`, phân tách quyền gửi (`circulation:renew-request`) và quyền duyệt (`circulation:renew-review`). Quy trình đi qua 2 bước: (A) `Student` hoặc `Teacher` gửi đề nghị gia hạn (`renewalRequestStatus = PENDING`) và hệ thống báo cho Thủ thư; (B) Thủ thư kiểm tra `BR-06` (`Borrowed`, `renewCount < policy.maxRenewals`, không có `BorrowRequest Approved` đang chờ giữ sách) để duyệt (`APPROVED`, cộng `dueDate` và tăng `renewCount`) hoặc từ chối (`REJECTED`) kèm thông báo và `AuditLog`.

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
