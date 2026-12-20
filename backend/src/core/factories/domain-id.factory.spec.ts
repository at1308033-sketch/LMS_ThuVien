import { DomainIdFactory } from './domain-id.factory';

describe('DomainIdFactory (Factory Pattern)', () => {
  const factory = new DomainIdFactory();

  it('creates formatted domain codes with year and prefix', () => {
    expect(factory.createCode('BR', 2026)).toMatch(/^BR-2026-\d{4}$/);
    expect(factory.createCode('BT', 2026)).toMatch(/^BT-2026-\d{4}$/);
    expect(factory.createCode('HS', 2026)).toMatch(/^HS-2026-\d{4}$/);
  });

  it('creates student and teacher LibraryCardNumber value objects', () => {
    const stCard = factory.createLibraryCardNumber('STUDENT', 2026, 7);
    const tcCard = factory.createLibraryCardNumber('TEACHER', 2026, 12);
    expect(stCard.getValue()).toBe('LIB-HS-2026-0007');
    expect(tcCard.getValue()).toBe('LIB-GV-2026-0012');
  });

  it('creates deterministic copy barcodes', () => {
    const barcode = factory.createCopyBarcode('DM', 3);
    expect(barcode.getValue()).toBe('CP-DM-003');
  });
});
