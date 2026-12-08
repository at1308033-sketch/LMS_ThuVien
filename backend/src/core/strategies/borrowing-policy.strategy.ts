import { Injectable } from '@nestjs/common';
import { ReaderType } from '@prisma/client';

/**
 * Strategy Pattern (OCP): Encapsulates borrowing limits and default loan durations
 * per ReaderType (Student, Lecturer, Public).
 */
export interface IBorrowingPolicyStrategy {
  readonly readerType: ReaderType;
  readonly label: string;
  readonly maxConcurrentBooks: number;
  readonly defaultLoanDays: number;
}

class StudentBorrowingPolicy implements IBorrowingPolicyStrategy {
  readonly readerType = ReaderType.STUDENT;
  readonly label = 'Sinh viên';
  readonly maxConcurrentBooks = 5;
  readonly defaultLoanDays = 14;
}

class LecturerBorrowingPolicy implements IBorrowingPolicyStrategy {
  readonly readerType = ReaderType.LECTURER;
  readonly label = 'Giảng viên';
  readonly maxConcurrentBooks = 10;
  readonly defaultLoanDays = 30;
}

class PublicBorrowingPolicy implements IBorrowingPolicyStrategy {
  readonly readerType = ReaderType.PUBLIC;
  readonly label = 'Độc giả tự do';
  readonly maxConcurrentBooks = 3;
  readonly defaultLoanDays = 7;
}

@Injectable()
export class BorrowingPolicyFactory {
  private readonly policies: Record<ReaderType, IBorrowingPolicyStrategy> = {
    [ReaderType.STUDENT]: new StudentBorrowingPolicy(),
    [ReaderType.LECTURER]: new LecturerBorrowingPolicy(),
    [ReaderType.PUBLIC]: new PublicBorrowingPolicy(),
  };

  getPolicy(type: ReaderType): IBorrowingPolicyStrategy {
    return this.policies[type] ?? this.policies[ReaderType.STUDENT];
  }
}
