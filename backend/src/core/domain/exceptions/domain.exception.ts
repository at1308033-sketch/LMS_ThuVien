export type DomainErrorKind =
  | 'VALIDATION'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT';

export abstract class DomainException extends Error {
  abstract readonly kind: DomainErrorKind;

  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class DomainValidationException extends DomainException {
  readonly kind = 'VALIDATION' as const;
}

export class DomainForbiddenException extends DomainException {
  readonly kind = 'FORBIDDEN' as const;
}

export class DomainNotFoundException extends DomainException {
  readonly kind = 'NOT_FOUND' as const;
}

export class DomainConflictException extends DomainException {
  readonly kind = 'CONFLICT' as const;
}

export class InvalidStateTransitionException extends DomainConflictException {
  constructor(entity: string, fromState: string, toState: string, detail?: string) {
    super(
      'INVALID_STATE_TRANSITION',
      detail ?? `Không thể chuyển trạng thái ${entity} từ ${fromState} sang ${toState}.`,
    );
  }
}
