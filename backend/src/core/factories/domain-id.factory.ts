import { randomUUID } from 'crypto';
import { CopyBarcode, LibraryCardNumber } from '../domain/value-objects/library-identifiers.vo';

export type DomainPrefix = 'BK' | 'CP' | 'BR' | 'BT' | 'HS' | 'GV' | 'NT' | 'AL';

/**
 * Factory Pattern (Pure TypeScript): Centralized creation of consistent
 * domain codes, copy barcodes, and school library card numbers.
 */
export class DomainIdFactory {
  createUuid(): string {
    return randomUUID();
  }

  createCode(prefix: DomainPrefix, year = new Date().getFullYear()): string {
    const suffix = Math.floor(1000 + Math.random() * 9000);
    return `${prefix}-${year}-${suffix}`;
  }

  createLibraryCardNumber(
    kind: 'STUDENT' | 'TEACHER',
    year = new Date().getFullYear(),
    sequence?: number,
  ): LibraryCardNumber {
    const tag = kind === 'TEACHER' ? 'GV' : 'HS';
    const seq =
      sequence !== undefined
        ? String(sequence).padStart(4, '0')
        : String(Math.floor(1000 + Math.random() * 9000));
    return new LibraryCardNumber(`LIB-${tag}-${year}-${seq}`);
  }

  createCopyBarcode(prefix: string, sequence: number): CopyBarcode {
    const clean = prefix.replace(/[^A-Z0-9-]/gi, '').toUpperCase().slice(0, 16) || 'BK';
    const seq = String(sequence).padStart(3, '0');
    return new CopyBarcode(`CP-${clean}-${seq}`);
  }
}
