import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY, ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const requiredPerms = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if ((!requiredRoles || !requiredRoles.length) && (!requiredPerms || !requiredPerms.length)) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();
    const userRoles: string[] = user?.roles ?? [];
    const userPerms: string[] = user?.permissions ?? [];

    if (requiredRoles?.length) {
      const hasRole = requiredRoles.some((r) => userRoles.includes(r));
      if (!hasRole) {
        throw new ForbiddenException('Vai trò hiện tại không có quyền thực hiện thao tác này.');
      }
    }

    if (requiredPerms?.length) {
      const hasPerm = requiredPerms.some((p) => userPerms.includes(p));
      if (!hasPerm) {
        throw new ForbiddenException('Bạn không có quyền truy cập chức năng này (BR-09).');
      }
    }

    return true;
  }
}
