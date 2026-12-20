import { Module } from '@nestjs/common';
import {
  BORROW_REQUEST_REPOSITORY,
  BORROW_TRANSACTION_REPOSITORY,
} from '../../core/domain/ports/repository.ports';
import { AcademicModule } from '../academic/academic.module';
import { InventoryModule } from '../inventory/inventory.module';
import { PolicyModule } from '../policy/policy.module';
import { BorrowingController } from './borrowing.controller';
import { BorrowingService } from './borrowing.service';
import {
  PrismaBorrowRequestRepository,
  PrismaBorrowTransactionRepository,
} from './repositories/prisma-borrowing.repository';

@Module({
  imports: [AcademicModule, PolicyModule, InventoryModule],
  controllers: [BorrowingController],
  providers: [
    BorrowingService,
    { provide: BORROW_REQUEST_REPOSITORY, useClass: PrismaBorrowRequestRepository },
    {
      provide: BORROW_TRANSACTION_REPOSITORY,
      useClass: PrismaBorrowTransactionRepository,
    },
  ],
  exports: [
    BorrowingService,
    BORROW_REQUEST_REPOSITORY,
    BORROW_TRANSACTION_REPOSITORY,
  ],
})
export class BorrowingModule {}
