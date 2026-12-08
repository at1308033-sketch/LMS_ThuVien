import { Injectable } from '@nestjs/common';

export type DomainPrefix = 'BK' | 'RD' | 'LN' | 'FN' | 'RS' | 'NT' | 'AL' | 'SUP';

/**
 * Factory Pattern: Centralized creation of consistent domain identifiers
 * and library card numbers across all modules.
 */
@Injectable()
export class DomainIdFactory {
  createId(prefix: DomainPrefix): string {
    const randomPart = Math.floor(1000 + Math.random() * 9000);
    const timeSuffix = Date.now().toString().slice(-3);
    return `${prefix}-${randomPart}${timeSuffix}`;
  }

  createLibraryCardNumber(year = new Date().getFullYear()): string {
    const num = Math.floor(100 + Math.random() * 900);
    return `LIB-${year}-${num}`;
  }
}
