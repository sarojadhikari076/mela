import { describe, expect, it } from 'vitest';

import { pseudonymFor, scrubText } from './erasure.js';

const SECRET = 'test-signing-secret';

describe('a pseudonym', () => {
  it('replaces the address with one that cannot receive mail', () => {
    const { email } = pseudonymFor('ada@example.com', SECRET);

    expect(email).not.toContain('ada');
    expect(email).not.toContain('example.com');
    // RFC 2606 reserves `.invalid`, so nothing can ever be delivered to it by accident.
    expect(email.endsWith('@erased.invalid')).toBe(true);
  });

  /** So an organiser's finance report still groups one erased buyer's orders as one buyer. */
  it('is the same every time for one address, and different for another', () => {
    expect(pseudonymFor('ada@example.com', SECRET).email).toBe(
      pseudonymFor('ada@example.com', SECRET).email,
    );
    expect(pseudonymFor('ada@example.com', SECRET).email).not.toBe(
      pseudonymFor('eve@example.com', SECRET).email,
    );
  });

  it('is case-insensitive, because an address is', () => {
    expect(pseudonymFor('Ada@Example.com', SECRET).email).toBe(
      pseudonymFor('ada@example.com', SECRET).email,
    );
  });

  /** Pseudonymisation, not anonymisation: without the secret the address cannot be guessed back. */
  it('needs the secret to be reproduced', () => {
    expect(pseudonymFor('ada@example.com', SECRET).email).not.toBe(
      pseudonymFor('ada@example.com', 'another secret').email,
    );
  });
});

describe('scrubbing someone out of free text', () => {
  const terms = [
    ['ada@example.com', 'erased@erased.invalid'],
    ['Ada Byron', 'Erased'],
    ['07700 900123', 'erased'],
  ] as const;

  it('replaces every mention, wherever it sits', () => {
    expect(
      scrubText('Email ada@example.com or call 07700 900123. Ada Byron lost a coat.', terms),
    ).toBe('Email erased@erased.invalid or call erased. Erased lost a coat.');
  });

  it('ignores case, because people type their own names however they like', () => {
    expect(scrubText('ADA@EXAMPLE.COM and ada byron', terms)).toBe(
      'erased@erased.invalid and Erased',
    );
  });

  it('replaces a term that appears more than once', () => {
    expect(scrubText('ada@example.com, ada@example.com', terms)).toBe(
      'erased@erased.invalid, erased@erased.invalid',
    );
  });

  it('leaves text that mentions nobody alone', () => {
    expect(scrubText('A blue coat, near the bar', terms)).toBe('A blue coat, near the bar');
  });

  /** A term like `.` or `+` in an address must not be read as a pattern. */
  it('treats a term as text, not a pattern', () => {
    expect(scrubText('a.a@example.com', [['a.a@example.com', 'gone']])).toBe('gone');
    expect(scrubText('aXa@example.com', [['a.a@example.com', 'gone']])).toBe('aXa@example.com');
  });

  it('skips an empty term, which would otherwise match everywhere', () => {
    expect(scrubText('left alone', [['', 'gone']])).toBe('left alone');
  });

  /** Or a short name would eat the middle of an ordinary word. */
  it('matches a whole word only', () => {
    expect(scrubText('Li lifted the lid', [['Li', 'Erased']])).toBe('Erased lifted the lid');
  });

  /** `\b` is ASCII-only, so a boundary after "José" would never match and the name would stay. */
  it('still finds a name that does not end in an ASCII letter', () => {
    expect(scrubText('José lost a coat', [['José', 'Erased']])).toBe('Erased lost a coat');
  });
});
