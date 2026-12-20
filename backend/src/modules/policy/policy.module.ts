import { Module } from '@nestjs/common';
import { POLICY_REPOSITORY } from '../../core/domain/ports/repository.ports';
import { PolicyController } from './policy.controller';
import { PolicyService } from './policy.service';
import { PrismaPolicyRepository } from './repositories/prisma-policy.repository';

@Module({
  controllers: [PolicyController],
  providers: [
    PolicyService,
    { provide: POLICY_REPOSITORY, useClass: PrismaPolicyRepository },
  ],
  exports: [PolicyService, POLICY_REPOSITORY],
})
export class PolicyModule {}
