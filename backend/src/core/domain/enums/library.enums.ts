export enum AccountStatus {
  ACTIVE = 'ACTIVE',
  LOCKED = 'LOCKED',
  INACTIVE = 'INACTIVE',
}

export enum EducationStage {
  PRIMARY = 'PRIMARY',
  SECONDARY = 'SECONDARY',
}

export enum BorrowerPolicyGroup {
  PRIMARY_STUDENT = 'PRIMARY_STUDENT',
  SECONDARY_STUDENT = 'SECONDARY_STUDENT',
  TEACHER = 'TEACHER',
}

export enum ReaderCardStatus {
  ACTIVE = 'ACTIVE',
  LOCKED = 'LOCKED',
  EXPIRED = 'EXPIRED',
}

export enum PhysicalCondition {
  GOOD = 'GOOD',
  WORN = 'WORN',
  DAMAGED = 'DAMAGED',
  LOST = 'LOST',
}

export enum BookCopyStatus {
  AVAILABLE = 'AVAILABLE',
  RESERVED = 'RESERVED',
  BORROWED = 'BORROWED',
  DAMAGED = 'DAMAGED',
  LOST = 'LOST',
}

export enum BorrowRequestStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
}

export enum BorrowTransactionStatus {
  BORROWED = 'BORROWED',
  OVERDUE = 'OVERDUE',
  RETURNED = 'RETURNED',
  LOST = 'LOST',
}

export enum RenewalRequestStatus {
  NONE = 'NONE',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum BorrowItemStatus {
  BORROWED = 'BORROWED',
  OVERDUE = 'OVERDUE',
  RETURNED = 'RETURNED',
  DAMAGED = 'DAMAGED',
  LOST = 'LOST',
}

export enum NotificationType {
  INFO = 'INFO',
  SUCCESS = 'SUCCESS',
  WARNING = 'WARNING',
  ERROR = 'ERROR',
}

export type SystemRoleCode = 'ADMIN' | 'LIBRARIAN' | 'TEACHER' | 'STUDENT';

export const Permissions = {
  AUTH_PROFILE: 'auth:profile',
  USER_MANAGE: 'user:manage',
  ACADEMIC_READ: 'academic:read',
  ACADEMIC_MANAGE: 'academic:manage',
  POLICY_READ: 'policy:read',
  POLICY_MANAGE: 'policy:manage',
  CATALOG_READ: 'catalog:read',
  CATALOG_MANAGE: 'catalog:manage',
  INVENTORY_MANAGE: 'inventory:manage',
  BORROW_REQUEST_CREATE: 'borrow-request:create',
  BORROW_REQUEST_REVIEW: 'borrow-request:review',
  CIRCULATION_CHECKOUT: 'circulation:checkout',
  CIRCULATION_RETURN: 'circulation:return',
  CIRCULATION_RENEW_REQUEST: 'circulation:renew-request',
  CIRCULATION_RENEW_REVIEW: 'circulation:renew-review',
  CIRCULATION_READ_OWN: 'circulation:read-own',
  CIRCULATION_READ_ALL: 'circulation:read-all',
  NOTIFICATION_READ_OWN: 'notification:read-own',
  REPORT_READ: 'report:read',
  AUDIT_READ: 'audit:read',
} as const;

export type PermissionCode = (typeof Permissions)[keyof typeof Permissions];
