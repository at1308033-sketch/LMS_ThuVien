import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BorrowRequestStatus as PrismaReqStatus, BorrowTransactionStatus as PrismaTxStatus } from '@prisma/client';
import {
  BORROW_POLICY_STRATEGY,
  VIOLATION_POLICY_STRATEGY,
} from '../../core/core.module';
import {
  BorrowRequestEntity,
  BorrowTransactionEntity,
} from '../../core/domain/entities/borrowing.entity';
import {
  BorrowItemStatus,
  BorrowRequestStatus,
  BorrowTransactionStatus,
  NotificationType,
  RenewalRequestStatus,
} from '../../core/domain/enums/library.enums';
import {
  DomainConflictException,
  DomainForbiddenException,
  DomainNotFoundException,
  DomainValidationException,
} from '../../core/domain/exceptions/domain.exception';
import {
  ACADEMIC_REPOSITORY,
  BOOK_COPY_REPOSITORY,
  BORROW_REQUEST_REPOSITORY,
  BORROW_TRANSACTION_REPOSITORY,
  IAcademicRepository,
  IBookCopyRepository,
  IBorrowRequestRepository,
  IBorrowTransactionRepository,
  IPolicyRepository,
  IUnitOfWork,
  POLICY_REPOSITORY,
  UNIT_OF_WORK,
} from '../../core/domain/ports/repository.ports';
import { IBorrowPolicyStrategy } from '../../core/domain/strategies/borrow-policy.strategy';
import { IViolationPolicyStrategy } from '../../core/domain/strategies/violation-policy.strategy';
import {
  AuditEventPayload,
  DomainEvents,
  NotificationEventPayload,
} from '../../core/events/domain-events';
import { DomainIdFactory } from '../../core/factories/domain-id.factory';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import {
  CheckoutBorrowDto,
  CreateBorrowRequestDto,
  ReturnBorrowItemsDto,
  ReviewBorrowRequestDto,
  ReviewRenewalDto,
} from './dto/borrowing.dto';

@Injectable()
export class BorrowingService {
  constructor(
    @Inject(UNIT_OF_WORK) private readonly uow: IUnitOfWork,
    @Inject(ACADEMIC_REPOSITORY) private readonly academicRepo: IAcademicRepository,
    @Inject(POLICY_REPOSITORY) private readonly policyRepo: IPolicyRepository,
    @Inject(BOOK_COPY_REPOSITORY) private readonly copyRepo: IBookCopyRepository,
    @Inject(BORROW_REQUEST_REPOSITORY)
    private readonly requestRepo: IBorrowRequestRepository,
    @Inject(BORROW_TRANSACTION_REPOSITORY)
    private readonly transactionRepo: IBorrowTransactionRepository,
    @Inject(BORROW_POLICY_STRATEGY)
    private readonly borrowPolicyStrategy: IBorrowPolicyStrategy,
    @Inject(VIOLATION_POLICY_STRATEGY)
    private readonly violationPolicyStrategy: IViolationPolicyStrategy,
    private readonly idFactory: DomainIdFactory,
    private readonly eventEmitter: EventEmitter2,
    private readonly prisma: PrismaService,
  ) {}

  async createBorrowRequest(actor: AuthenticatedUser, dto: CreateBorrowRequestDto) {
    const uniqueBookIds = [...new Set(dto.bookIds)];
    const profile = await this.academicRepo.findBorrowerProfileByUserId(actor.id);
    if (!profile) {
      throw new DomainForbiddenException(
        'BORROWER_PROFILE_MISSING',
        'Tài khoản chưa được gắn hồ sơ Học sinh hoặc Giáo viên hợp lệ (BR-02).',
      );
    }

    const [overdueCount, activeBorrowedCount, openRequestCount, policy, availableMap] =
      await Promise.all([
        this.transactionRepo.countOverdueByUserId(actor.id),
        this.transactionRepo.countActiveBorrowedCopiesByUserId(actor.id),
        this.requestRepo.countOpenRequestsByUserId(actor.id),
        this.policyRepo.findByTargetGroup(profile.getPolicyGroup()),
        this.copyRepo.countAvailableByBookIds(uniqueBookIds),
      ]);

    this.violationPolicyStrategy.assertNoOverdueBlock(overdueCount);
    if (!policy) {
      throw new DomainNotFoundException(
        'POLICY_MISSING',
        `Chưa cấu hình chính sách cho nhóm ${profile.getPolicyGroup()}.`,
      );
    }

    this.borrowPolicyStrategy.validateBorrowEligibility(
      profile,
      activeBorrowedCount + openRequestCount,
      uniqueBookIds.length,
      policy,
    );

    for (const bookId of uniqueBookIds) {
      if ((availableMap.get(bookId) ?? 0) < 1) {
        throw new DomainConflictException(
          'BOOK_OUT_OF_COPIES',
          'Có đầu sách hiện không còn bản sao sẵn sàng để đăng ký mượn.',
        );
      }
    }

    const entity = new BorrowRequestEntity({
      id: this.idFactory.createUuid(),
      requestCode: this.idFactory.createCode('BR'),
      requesterUserId: actor.id,
      status: BorrowRequestStatus.PENDING,
      requestedAt: new Date(),
      notes: dto.notes?.trim() || null,
      items: uniqueBookIds.map((bookId) => ({
        id: this.idFactory.createUuid(),
        bookId,
        quantity: 1,
      })),
    });

    await this.requestRepo.save(entity);

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'BORROW_REQUEST_CREATE',
        'BorrowRequest',
        entity.id,
        actor.id,
        actor.email,
        null,
        { requestCode: entity.requestCode, bookCount: uniqueBookIds.length },
      ),
    );

    return this.getRequestDetail(entity.id);
  }

  async cancelBorrowRequest(requestId: string, actor: AuthenticatedUser) {
    const entity = await this.requestRepo.findById(requestId);
    if (!entity) throw new NotFoundException('Không tìm thấy yêu cầu mượn.');
    entity.cancel(actor.id);
    await this.requestRepo.save(entity);
    return this.getRequestDetail(entity.id);
  }

  async reviewBorrowRequest(
    requestId: string,
    librarian: AuthenticatedUser,
    dto: ReviewBorrowRequestDto,
  ) {
    const reviewed = await this.uow.runInTransaction(async (tx) => {
      const entity = await this.requestRepo.findById(requestId, tx);
      if (!entity) {
        throw new DomainNotFoundException(
          'REQUEST_NOT_FOUND',
          'Không tìm thấy yêu cầu mượn sách.',
        );
      }

      if (dto.decision === 'REJECT') {
        entity.reject(librarian.id, dto.rejectionReason || '');
        await this.requestRepo.save(entity, tx);
        return entity;
      }

      const profile = await this.academicRepo.findBorrowerProfileByUserId(
        entity.requesterUserId,
        tx,
      );
      if (!profile) {
        throw new DomainForbiddenException(
          'BORROWER_PROFILE_MISSING',
          'Hồ sơ người mượn không hợp lệ (BR-02).',
        );
      }
      profile.assertCanBorrow();

      const policy = await this.policyRepo.findByTargetGroup(profile.getPolicyGroup(), tx);
      if (!policy) {
        throw new DomainNotFoundException('POLICY_MISSING', 'Thiếu cấu hình chính sách.');
      }

      const assignments = new Map<string, string>();
      const chosenIds: string[] = [];
      for (const item of entity.items) {
        const copy = await this.copyRepo.findFirstAvailableForUpdate(
          item.bookId,
          chosenIds,
          tx,
        );
        if (!copy) {
          throw new DomainConflictException(
            'NO_AVAILABLE_COPY_TO_RESERVE',
            'Không còn bản sao khả dụng để giữ chỗ cho yêu cầu này.',
          );
        }
        copy.reserve();
        await this.copyRepo.save(copy, tx);
        assignments.set(item.bookId, copy.id);
        chosenIds.push(copy.id);
      }

      const now = new Date();
      const holdExpiresAt = this.borrowPolicyStrategy.calculateHoldExpiration(now, policy);
      entity.approve(librarian.id, assignments, holdExpiresAt, now);
      await this.requestRepo.save(entity, tx);
      return entity;
    });

    const isApproved = reviewed.status === BorrowRequestStatus.APPROVED;
    this.eventEmitter.emit(
      DomainEvents.NOTIFICATION_CREATED,
      new NotificationEventPayload(
        reviewed.requesterUserId,
        isApproved
          ? 'Yêu cầu mượn sách đã được duyệt'
          : 'Yêu cầu mượn sách bị từ chối',
        isApproved
          ? `Phiếu yêu cầu ${reviewed.requestCode} đã được duyệt và giữ bản sao tại quầy thư viện.`
          : `Phiếu yêu cầu ${reviewed.requestCode} đã bị từ chối: ${reviewed.snapshot().rejectionReason}`,
        isApproved ? NotificationType.SUCCESS : NotificationType.WARNING,
        isApproved ? 'BORROW_APPROVED' : 'BORROW_REJECTED',
        'BorrowRequest',
        reviewed.id,
      ),
    );
    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        isApproved ? 'BORROW_REQUEST_APPROVE' : 'BORROW_REQUEST_REJECT',
        'BorrowRequest',
        reviewed.id,
        librarian.id,
        librarian.email,
      ),
    );

    return this.getRequestDetail(reviewed.id);
  }

  async checkout(librarian: AuthenticatedUser, dto: CheckoutBorrowDto) {
    const createdTx = await this.uow.runInTransaction(async (tx) => {
      let borrowerUserId = dto.borrowerUserId;
      let borrowRequestEntity: BorrowRequestEntity | null = null;
      let copyIdsToBorrow: string[] = [];
      const reservedIdsForRequest = new Set<string>();

      if (dto.borrowRequestId) {
        borrowRequestEntity = await this.requestRepo.findById(dto.borrowRequestId, tx);
        if (!borrowRequestEntity) {
          throw new DomainNotFoundException(
            'REQUEST_NOT_FOUND',
            'Không tìm thấy phiếu yêu cầu mượn.',
          );
        }
        if (borrowRequestEntity.status !== BorrowRequestStatus.APPROVED) {
          throw new DomainConflictException(
            'REQUEST_NOT_APPROVED',
            'Chỉ phiếu yêu cầu đã duyệt (APPROVED) mới được giao sách.',
          );
        }
        borrowerUserId = borrowRequestEntity.requesterUserId;
        for (const item of borrowRequestEntity.items) {
          if (!item.assignedCopyId) {
            throw new DomainConflictException(
              'REQUEST_MISSING_COPY',
              'Phiếu yêu cầu chưa được gán bản sao giữ chỗ.',
            );
          }
          copyIdsToBorrow.push(item.assignedCopyId);
          reservedIdsForRequest.add(item.assignedCopyId);
        }
      } else {
        if (!borrowerUserId || !dto.copyCodes?.length) {
          throw new DomainValidationException(
            'CHECKOUT_INPUT_INVALID',
            'Cần chọn bạn đọc và nhập ít nhất một mã bản sao hoặc chọn phiếu yêu cầu đã duyệt.',
          );
        }
        const uniqueCodes = [...new Set(dto.copyCodes.map((c) => c.trim().toUpperCase()))];
        for (const code of uniqueCodes) {
          const copy = await this.copyRepo.findByCopyCode(code, tx);
          if (!copy) {
            throw new DomainNotFoundException(
              'COPY_NOT_FOUND',
              `Không tìm thấy bản sao có mã ${code}.`,
            );
          }
          copyIdsToBorrow.push(copy.id);
        }
      }

      const profile = await this.academicRepo.findBorrowerProfileByUserId(borrowerUserId!, tx);
      if (!profile) {
        throw new DomainForbiddenException(
          'BORROWER_PROFILE_MISSING',
          'Không tìm thấy hồ sơ Học sinh hoặc Giáo viên hợp lệ (BR-02).',
        );
      }

      const [overdueCount, activeBorrowedCount, policy, lockedCopies] = await Promise.all([
        this.transactionRepo.countOverdueByUserId(borrowerUserId!, tx),
        this.transactionRepo.countActiveBorrowedCopiesByUserId(borrowerUserId!, tx),
        this.policyRepo.findByTargetGroup(profile.getPolicyGroup(), tx),
        this.copyRepo.findByIdsForUpdate(copyIdsToBorrow, tx),
      ]);

      this.violationPolicyStrategy.assertNoOverdueBlock(overdueCount);
      if (!policy) {
        throw new DomainNotFoundException('POLICY_MISSING', 'Thiếu cấu hình chính sách.');
      }
      this.borrowPolicyStrategy.validateBorrowEligibility(
        profile,
        activeBorrowedCount,
        copyIdsToBorrow.length,
        policy,
      );

      if (lockedCopies.length !== copyIdsToBorrow.length) {
        throw new DomainNotFoundException(
          'COPY_MISSING',
          'Một số bản sao không còn tồn tại hoặc đã ngừng lưu hành.',
        );
      }

      for (const copy of lockedCopies) {
        copy.markBorrowed(reservedIdsForRequest.has(copy.id));
        await this.copyRepo.save(copy, tx);
      }

      const now = new Date();
      const dueDate = this.borrowPolicyStrategy.calculateDueDate(now, policy);
      const txEntity = new BorrowTransactionEntity({
        id: this.idFactory.createUuid(),
        transactionCode: this.idFactory.createCode('BT'),
        borrowerUserId: borrowerUserId!,
        librarianUserId: librarian.id,
        borrowRequestId: borrowRequestEntity?.id ?? null,
        policyId: policy.id,
        borrowDate: now,
        dueDate,
        renewCount: 0,
        renewalRequestStatus: RenewalRequestStatus.NONE,
        status: BorrowTransactionStatus.BORROWED,
        notes: dto.notes?.trim() || null,
        items: lockedCopies.map((copy) => ({
          id: this.idFactory.createUuid(),
          bookCopyId: copy.id,
          status: BorrowItemStatus.BORROWED,
        })),
      });

      await this.transactionRepo.save(txEntity, tx);
      return txEntity;
    });

    this.eventEmitter.emit(
      DomainEvents.NOTIFICATION_CREATED,
      new NotificationEventPayload(
        createdTx.borrowerUserId,
        'Xác nhận giao sách thành công',
        `Phiếu mượn ${createdTx.transactionCode} gồm ${createdTx.items.length} cuốn đã được giao. Hạn trả: ${createdTx.dueDate.toISOString().slice(0, 10)}.`,
        NotificationType.SUCCESS,
        'CHECKOUT_CONFIRMED',
        'BorrowTransaction',
        createdTx.id,
      ),
    );
    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'CIRCULATION_CHECKOUT',
        'BorrowTransaction',
        createdTx.id,
        librarian.id,
        librarian.email,
        null,
        { transactionCode: createdTx.transactionCode, copyCount: createdTx.items.length },
      ),
    );

    return this.getTransactionDetail(createdTx.id);
  }

  async returnItems(
    transactionId: string,
    librarian: AuthenticatedUser,
    dto: ReturnBorrowItemsDto,
  ) {
    const result = await this.uow.runInTransaction(async (tx) => {
      const txEntity = await this.transactionRepo.findById(transactionId, tx);
      if (!txEntity) {
        throw new DomainNotFoundException(
          'TRANSACTION_NOT_FOUND',
          'Không tìm thấy giao dịch mượn sách.',
        );
      }

      const profile = await this.academicRepo.findBorrowerProfileByUserId(
        txEntity.borrowerUserId,
        tx,
      );
      const policy = profile
        ? await this.policyRepo.findByTargetGroup(profile.getPolicyGroup(), tx)
        : null;

      const targetCopyIds: string[] = [];
      const conditionByCopyId = new Map<string, { condition: any; note?: string }>();
      for (const entry of dto.items) {
        let copyId = entry.bookCopyId;
        if (!copyId && entry.copyCode) {
          const found = await this.copyRepo.findByCopyCode(entry.copyCode, tx);
          if (!found) {
            throw new DomainNotFoundException(
              'COPY_NOT_FOUND',
              `Không tìm thấy bản sao ${entry.copyCode}.`,
            );
          }
          copyId = found.id;
        }
        if (!copyId) {
          throw new DomainValidationException(
            'RETURN_COPY_REQUIRED',
            'Cần cung cấp mã bản sao khi xác nhận trả sách.',
          );
        }
        targetCopyIds.push(copyId);
        conditionByCopyId.set(copyId, {
          condition: entry.condition,
          note: entry.violationNote,
        });
      }

      const lockedCopies = await this.copyRepo.findByIdsForUpdate(targetCopyIds, tx);
      const copyMap = new Map(lockedCopies.map((c) => [c.id, c]));
      const now = new Date();
      let incidentsCount = 0;

      for (const copyId of targetCopyIds) {
        const copy = copyMap.get(copyId);
        if (!copy) {
          throw new DomainNotFoundException('COPY_NOT_FOUND', 'Bản sao không tồn tại.');
        }
        const entry = conditionByCopyId.get(copyId)!;
        const assessment = policy
          ? this.violationPolicyStrategy.assessReturnCondition(
              entry.condition,
              copy.unitPrice,
              policy,
              entry.note,
            )
          : {
              shouldRecordIncident: false,
              compensationAmount: 0,
              noteSummary: entry.note ?? null,
            };

        if (assessment.shouldRecordIncident) incidentsCount++;

        copy.returnWithCondition(entry.condition);
        await this.copyRepo.save(copy, tx);

        txEntity.returnItem(
          copyId,
          entry.condition,
          now,
          librarian.id,
          assessment.noteSummary ?? undefined,
          assessment.compensationAmount > 0 ? assessment.compensationAmount : undefined,
        );
      }

      await this.transactionRepo.save(txEntity, tx);
      return { txEntity, incidentsCount };
    });

    this.eventEmitter.emit(
      DomainEvents.NOTIFICATION_CREATED,
      new NotificationEventPayload(
        result.txEntity.borrowerUserId,
        result.incidentsCount > 0
          ? 'Xác nhận trả sách (có ghi nhận tình trạng)'
          : 'Xác nhận trả sách thành công',
        `Giao dịch ${result.txEntity.transactionCode} hiện ở trạng thái ${result.txEntity.status}.`,
        result.incidentsCount > 0 ? NotificationType.WARNING : NotificationType.SUCCESS,
        'RETURN_CONFIRMED',
        'BorrowTransaction',
        result.txEntity.id,
      ),
    );
    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'CIRCULATION_RETURN',
        'BorrowTransaction',
        result.txEntity.id,
        librarian.id,
        librarian.email,
        null,
        { status: result.txEntity.status, incidentsCount: result.incidentsCount },
      ),
    );

    return this.getTransactionDetail(result.txEntity.id);
  }

  async requestRenewal(transactionId: string, actor: AuthenticatedUser) {
    const txEntity = await this.transactionRepo.findById(transactionId);
    if (!txEntity) {
      throw new DomainNotFoundException('TRANSACTION_NOT_FOUND', 'Không tìm thấy giao dịch mượn.');
    }

    txEntity.requestRenewal(actor.id);
    await this.transactionRepo.save(txEntity);

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        'RENEWAL_REQUEST',
        'BorrowTransaction',
        txEntity.id,
        actor.id,
        actor.email,
      ),
    );

    return this.getTransactionDetail(txEntity.id);
  }

  async reviewRenewal(
    transactionId: string,
    librarian: AuthenticatedUser,
    dto: ReviewRenewalDto,
  ) {
    const updated = await this.uow.runInTransaction(async (tx) => {
      const txEntity = await this.transactionRepo.findById(transactionId, tx);
      if (!txEntity) {
        throw new DomainNotFoundException('TRANSACTION_NOT_FOUND', 'Không tìm thấy giao dịch mượn.');
      }

      if (!dto.approve) {
        txEntity.rejectRenewal(dto.note || 'Thủ thư từ chối yêu cầu gia hạn.');
        await this.transactionRepo.save(txEntity, tx);
        return txEntity;
      }

      const profile = await this.academicRepo.findBorrowerProfileByUserId(
        txEntity.borrowerUserId,
        tx,
      );
      if (!profile) {
        throw new DomainForbiddenException(
          'BORROWER_PROFILE_MISSING',
          'Hồ sơ bạn đọc không hợp lệ.',
        );
      }

      const policy = await this.policyRepo.findByTargetGroup(profile.getPolicyGroup(), tx);
      if (!policy) {
        throw new DomainNotFoundException('POLICY_MISSING', 'Thiếu cấu hình chính sách.');
      }

      const copyRows = await this.prisma.bookCopy.findMany({
        where: { id: { in: txEntity.items.map((i) => i.bookCopyId) } },
        select: { bookId: true },
      });
      const bookIds = [...new Set(copyRows.map((c) => c.bookId))];
      const hasWaiting = await this.requestRepo.hasApprovedWaitingRequestForBooks(bookIds, tx);

      this.borrowPolicyStrategy.applyRenewalApproval(txEntity, policy, hasWaiting, dto.note);
      await this.transactionRepo.save(txEntity, tx);
      return txEntity;
    });

    const approved = updated.renewalRequestStatus === RenewalRequestStatus.APPROVED;
    this.eventEmitter.emit(
      DomainEvents.NOTIFICATION_CREATED,
      new NotificationEventPayload(
        updated.borrowerUserId,
        approved ? 'Yêu cầu gia hạn đã được duyệt' : 'Yêu cầu gia hạn bị từ chối',
        approved
          ? `Phiếu ${updated.transactionCode} đã được gia hạn đến ngày ${updated.dueDate.toISOString().slice(0, 10)}.`
          : `Yêu cầu gia hạn phiếu ${updated.transactionCode} bị từ chối: ${updated.snapshot().renewalReviewNote ?? ''}`,
        approved ? NotificationType.SUCCESS : NotificationType.WARNING,
        'RENEWAL_RESULT',
        'BorrowTransaction',
        updated.id,
      ),
    );
    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload(
        approved ? 'RENEWAL_APPROVE' : 'RENEWAL_REJECT',
        'BorrowTransaction',
        updated.id,
        librarian.id,
        librarian.email,
      ),
    );

    return this.getTransactionDetail(updated.id);
  }

  async sweepOverdueTransactions(actor: AuthenticatedUser) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const candidates = await this.prisma.borrowTransaction.findMany({
      where: {
        status: PrismaTxStatus.BORROWED,
        dueDate: { lt: today },
      },
      select: { id: true, transactionCode: true, borrowerUserId: true },
    });

    let updatedCount = 0;
    for (const c of candidates) {
      const entity = await this.transactionRepo.findById(c.id);
      if (entity && entity.markOverdue(new Date())) {
        await this.transactionRepo.save(entity);
        updatedCount++;
        this.eventEmitter.emit(
          DomainEvents.NOTIFICATION_CREATED,
          new NotificationEventPayload(
            c.borrowerUserId,
            'Thông báo sách quá hạn trả',
            `Phiếu mượn ${c.transactionCode} đã quá hạn trả. Vui lòng hoàn trả sách về thư viện.`,
            NotificationType.WARNING,
            'OVERDUE',
            'BorrowTransaction',
            c.id,
          ),
        );
      }
    }

    this.eventEmitter.emit(
      DomainEvents.AUDIT_RECORDED,
      new AuditEventPayload('OVERDUE_SWEEP', 'BorrowTransaction', null, actor.id, actor.email, null, {
        markedOverdue: updatedCount,
      }),
    );

    return { markedOverdue: updatedCount };
  }

  async listRequests(filter: { requesterUserId?: string; status?: PrismaReqStatus }) {
    return this.prisma.borrowRequest.findMany({
      where: {
        ...(filter.requesterUserId ? { requesterUserId: filter.requesterUserId } : {}),
        ...(filter.status ? { status: filter.status } : {}),
      },
      include: {
        requester: {
          select: {
            id: true,
            fullName: true,
            email: true,
            studentProfile: {
              select: {
                studentCode: true,
                libraryCardNumber: true,
                schoolClass: { select: { name: true, educationLevel: true } },
              },
            },
            teacherProfile: {
              select: { teacherCode: true, libraryCardNumber: true, department: true },
            },
          },
        },
        items: {
          include: {
            book: { select: { id: true, title: true, coverUrl: true } },
            assignedCopy: { select: { id: true, copyCode: true, shelfLocation: true } },
          },
        },
      },
      orderBy: { requestedAt: 'desc' },
    });
  }

  async getRequestDetail(id: string) {
    const row = await this.prisma.borrowRequest.findUnique({
      where: { id },
      include: {
        requester: {
          select: { id: true, fullName: true, email: true },
        },
        items: {
          include: {
            book: { select: { id: true, title: true, coverUrl: true } },
            assignedCopy: { select: { id: true, copyCode: true, shelfLocation: true } },
          },
        },
      },
    });
    if (!row) throw new NotFoundException('Không tìm thấy yêu cầu mượn.');
    return row;
  }

  async listTransactions(filter: {
    borrowerUserId?: string;
    status?: PrismaTxStatus;
    pendingRenewalOnly?: boolean;
  }) {
    return this.prisma.borrowTransaction.findMany({
      where: {
        ...(filter.borrowerUserId ? { borrowerUserId: filter.borrowerUserId } : {}),
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.pendingRenewalOnly
          ? { renewalRequestStatus: RenewalRequestStatus.PENDING }
          : {}),
      },
      include: {
        borrower: {
          select: {
            id: true,
            fullName: true,
            email: true,
            studentProfile: {
              select: {
                studentCode: true,
                libraryCardNumber: true,
                schoolClass: { select: { name: true, educationLevel: true } },
              },
            },
            teacherProfile: {
              select: { teacherCode: true, libraryCardNumber: true, department: true },
            },
          },
        },
        policy: { select: { targetGroup: true, maxRenewals: true, renewalDays: true } },
        items: {
          include: {
            bookCopy: {
              select: {
                id: true,
                copyCode: true,
                shelfLocation: true,
                book: { select: { id: true, title: true, coverUrl: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getTransactionDetail(id: string) {
    const row = await this.prisma.borrowTransaction.findUnique({
      where: { id },
      include: {
        borrower: { select: { id: true, fullName: true, email: true } },
        policy: true,
        items: {
          include: {
            bookCopy: {
              include: { book: { select: { id: true, title: true, coverUrl: true } } },
            },
          },
        },
      },
    });
    if (!row) throw new NotFoundException('Không tìm thấy giao dịch mượn sách.');
    return row;
  }
}
