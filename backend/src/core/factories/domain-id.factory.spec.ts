import { DomainIdFactory } from './domain-id.factory';

describe('DomainIdFactory (Factory Pattern)', () => {
  const factory = new DomainIdFactory();

  it('creates prefixed domain IDs', () => {
    expect(factory.createId('LN')).toMatch(/^LN-\d{7}$/);
    expect(factory.createId('RD')).toMatch(/^RD-\d{7}$/);
    expect(factory.createId('FN')).toMatch(/^FN-\d{7}$/);
  });

  it('creates formatted library card numbers', () => {
    expect(factory.createLibraryCardNumber(2026)).toMatch(/^LIB-2026-\d{3}$/);
  });
});
