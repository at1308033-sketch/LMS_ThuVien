import { AccountStatus, SystemRoleCode } from '../enums/library.enums';
import {
  DomainForbiddenException,
  InvalidStateTransitionException,
} from '../exceptions/domain.exception';

export interface PermissionProps {
  id: string;
  code: string;
  module: string;
  description?: string | null;
}

export class PermissionEntity {
  constructor(public readonly props: PermissionProps) {}

  get code(): string {
    return this.props.code;
  }
}

export interface RoleProps {
  id: string;
  code: SystemRoleCode | string;
  name: string;
  permissions: string[];
}

export class RoleEntity {
  constructor(public readonly props: RoleProps) {}

  get code(): string {
    return this.props.code;
  }

  hasPermission(permissionCode: string): boolean {
    return this.props.permissions.includes(permissionCode);
  }
}

export interface UserProps {
  id: string;
  username: string;
  email: string;
  fullName: string;
  passwordHash: string;
  avatarUrl?: string | null;
  status: AccountStatus;
  failedLoginAttempts: number;
  lockedUntil?: Date | null;
  lastLoginAt?: Date | null;
  deletedAt?: Date | null;
  roles: RoleEntity[];
}

export class UserEntity {
  constructor(private readonly props: UserProps) {}

  get id(): string {
    return this.props.id;
  }
  get username(): string {
    return this.props.username;
  }
  get email(): string {
    return this.props.email;
  }
  get fullName(): string {
    return this.props.fullName;
  }
  get passwordHash(): string {
    return this.props.passwordHash;
  }
  get avatarUrl(): string | null | undefined {
    return this.props.avatarUrl;
  }
  get status(): AccountStatus {
    return this.props.status;
  }
  get failedLoginAttempts(): number {
    return this.props.failedLoginAttempts;
  }
  get lockedUntil(): Date | null | undefined {
    return this.props.lockedUntil;
  }
  get lastLoginAt(): Date | null | undefined {
    return this.props.lastLoginAt;
  }

  isActive(now = new Date()): boolean {
    if (this.props.deletedAt) return false;
    if (this.props.status !== AccountStatus.ACTIVE) return false;
    if (this.props.lockedUntil && this.props.lockedUntil > now) return false;
    return true;
  }

  assertActive(now = new Date()): void {
    if (!this.isActive(now)) {
      throw new DomainForbiddenException(
        'ACCOUNT_INACTIVE',
        'Tài khoản đã bị khóa hoặc ngừng hoạt động (BR-01).',
      );
    }
  }

  getRoleCodes(): string[] {
    return this.props.roles.map((r) => r.code);
  }

  getPermissionCodes(): string[] {
    const set = new Set<string>();
    for (const r of this.props.roles) {
      for (const p of r.props.permissions) set.add(p);
    }
    return [...set];
  }

  hasRole(roleCode: string): boolean {
    return this.props.roles.some((r) => r.code === roleCode);
  }

  hasPermission(permissionCode: string): boolean {
    return this.props.roles.some((r) => r.hasPermission(permissionCode));
  }

  recordFailedLogin(now = new Date(), maxAttempts = 5, lockMinutes = 15): void {
    this.props.failedLoginAttempts += 1;
    if (this.props.failedLoginAttempts >= maxAttempts) {
      this.props.lockedUntil = new Date(now.getTime() + lockMinutes * 60_000);
    }
  }

  recordSuccessfulLogin(now = new Date()): void {
    this.props.failedLoginAttempts = 0;
    this.props.lockedUntil = null;
    this.props.lastLoginAt = now;
  }

  lock(): void {
    if (this.props.status === AccountStatus.LOCKED) {
      throw new InvalidStateTransitionException(
        'User',
        this.props.status,
        AccountStatus.LOCKED,
        'Tài khoản đã ở trạng thái khóa.',
      );
    }
    this.props.status = AccountStatus.LOCKED;
  }

  activate(): void {
    this.props.status = AccountStatus.ACTIVE;
    this.props.failedLoginAttempts = 0;
    this.props.lockedUntil = null;
  }

  snapshot(): UserProps {
    return { ...this.props };
  }
}
