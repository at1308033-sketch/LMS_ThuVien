import { BadRequestException, Injectable } from '@nestjs/common';
import { BookStatus } from '@prisma/client';

/**
 * State Pattern: Encapsulates borrowing & reservation rules for a Book's status.
 */
export interface IBookState {
  readonly status: BookStatus;
  assertCanBorrow(bookCode: string): void;
  assertCanReserve(bookCode: string): void;
}

class AvailableBookState implements IBookState {
  readonly status = BookStatus.AVAILABLE;

  assertCanBorrow(): void {
    // Valid: AVAILABLE -> BORROWED
  }

  assertCanReserve(): void {
    // Readers can reserve available books for pickup
  }
}

class BorrowedBookState implements IBookState {
  readonly status = BookStatus.BORROWED;

  assertCanBorrow(bookCode: string): void {
    throw new BadRequestException(
      `Sách ${bookCode} hiện đang được mượn, không thể tạo phiếu mượn mới.`,
    );
  }

  assertCanReserve(): void {
    // Valid: readers can reserve borrowed books to queue for next availability
  }
}

class MaintenanceBookState implements IBookState {
  readonly status = BookStatus.MAINTENANCE;

  assertCanBorrow(bookCode: string): void {
    throw new BadRequestException(
      `Sách ${bookCode} đang ở trạng thái bảo trì, không thể cho mượn.`,
    );
  }

  assertCanReserve(bookCode: string): void {
    throw new BadRequestException(
      `Sách ${bookCode} đang bảo trì, tạm ngưng nhận đặt trước.`,
    );
  }
}

@Injectable()
export class BookStateFactory {
  private readonly states: Record<BookStatus, IBookState> = {
    [BookStatus.AVAILABLE]: new AvailableBookState(),
    [BookStatus.BORROWED]: new BorrowedBookState(),
    [BookStatus.MAINTENANCE]: new MaintenanceBookState(),
  };

  getState(status: BookStatus): IBookState {
    return this.states[status];
  }
}
