import { DomainValidationException } from '../exceptions/domain.exception';

export class LibraryCardNumber {
  private readonly value: string;

  constructor(raw: string) {
    const normalized = raw.trim().toUpperCase();
    if (!normalized || normalized.length < 4 || normalized.length > 30) {
      throw new DomainValidationException(
        'INVALID_CARD_NUMBER',
        'Số thẻ thư viện không hợp lệ (tối thiểu 4, tối đa 30 ký tự).',
      );
    }
    this.value = normalized;
  }

  getValue(): string {
    return this.value;
  }

  equals(other: LibraryCardNumber): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}

export class CopyBarcode {
  private readonly value: string;

  constructor(raw: string) {
    const normalized = raw.trim().toUpperCase();
    if (!normalized || normalized.length < 3 || normalized.length > 40) {
      throw new DomainValidationException(
        'INVALID_COPY_BARCODE',
        'Mã định danh bản sao (copyCode) không hợp lệ (3 đến 40 ký tự).',
      );
    }
    this.value = normalized;
  }

  getValue(): string {
    return this.value;
  }

  equals(other: CopyBarcode): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
