import { SetMetadata } from '@nestjs/common';
import { PermissionCode, SystemRoleCode } from '../../../core/domain/enums/library.enums';

export const ROLES_KEY = 'roles';
export const PERMISSIONS_KEY = 'permissions';

export const Roles = (...roles: SystemRoleCode[]) => SetMetadata(ROLES_KEY, roles);
export const PermissionsRequired = (...permissions: PermissionCode[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
