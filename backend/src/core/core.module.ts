import { Global, Module } from '@nestjs/common';
import { UNIT_OF_WORK } from './domain/ports/repository.ports';
import { ConfigurableBorrowPolicyStrategy } from './domain/strategies/borrow-policy.strategy';
import { SchoolViolationPolicyStrategy } from './domain/strategies/violation-policy.strategy';
import { DomainEventListeners } from './events/event-listeners.service';
import { DomainIdFactory } from './factories/domain-id.factory';
import { PrismaUnitOfWork } from './infrastructure/prisma-unit-of-work';
import {
  EmailNotificationStrategy,
  InAppNotificationStrategy,
  NotificationDispatcherService,
} from './strategies/notification-channel.strategy';

export const BORROW_POLICY_STRATEGY = Symbol('IBorrowPolicyStrategy');
export const VIOLATION_POLICY_STRATEGY = Symbol('IViolationPolicyStrategy');

@Global()
@Module({
  providers: [
    DomainIdFactory,
    DomainEventListeners,
    PrismaUnitOfWork,
    { provide: UNIT_OF_WORK, useExisting: PrismaUnitOfWork },
    { provide: BORROW_POLICY_STRATEGY, useClass: ConfigurableBorrowPolicyStrategy },
    { provide: VIOLATION_POLICY_STRATEGY, useClass: SchoolViolationPolicyStrategy },
    InAppNotificationStrategy,
    EmailNotificationStrategy,
    NotificationDispatcherService,
  ],
  exports: [
    DomainIdFactory,
    UNIT_OF_WORK,
    PrismaUnitOfWork,
    BORROW_POLICY_STRATEGY,
    VIOLATION_POLICY_STRATEGY,
    InAppNotificationStrategy,
    EmailNotificationStrategy,
    NotificationDispatcherService,
  ],
})
export class CoreModule {}
