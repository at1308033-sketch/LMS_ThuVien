import { Module } from '@nestjs/common';
import { UsersRbacController } from './users-rbac.controller';
import { UsersRbacService } from './users-rbac.service';

@Module({
  controllers: [UsersRbacController],
  providers: [UsersRbacService],
  exports: [UsersRbacService],
})
export class UsersRbacModule {}
