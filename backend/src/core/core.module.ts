import { Global, Module } from '@nestjs/common';
import { DomainIdFactory } from './factories/domain-id.factory';
import { DomainEventListeners } from './events/event-listeners.service';
import { FineStrategyFactory } from './strategies/fine-calculation.strategy';
import {
  EmailNotificationStrategy,
  InAppNotificationStrategy,
  NotificationDispatcherService,
} from './strategies/notification-channel.strategy';
import { LoanStateFactory } from './states/loan.state';
import { BookStateFactory } from './states/book.state';

@Global()
@Module({
  providers: [
    DomainIdFactory,
    DomainEventListeners,
    FineStrategyFactory,
    InAppNotificationStrategy,
    EmailNotificationStrategy,
    NotificationDispatcherService,
    LoanStateFactory,
    BookStateFactory,
  ],
  exports: [
    DomainIdFactory,
    FineStrategyFactory,
    InAppNotificationStrategy,
    EmailNotificationStrategy,
    NotificationDispatcherService,
    LoanStateFactory,
    BookStateFactory,
  ],
})
export class CoreModule {}
