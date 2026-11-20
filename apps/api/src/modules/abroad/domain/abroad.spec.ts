import { describe, expect, it } from 'vitest';

import { forTheHost, isShowable, newPageKey, qrImageKey, qrUploadKey } from './abroad.js';

const at = (minutes: number) => new Date(Date.UTC(2026, 11, 5, 12, minutes));

describe('the page from abroad', () => {
  it('opens for an agreed function only, before its day or after', () => {
    expect(
      (['ENQUIRY', 'HELD', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const).map(isShowable),
    ).toEqual([false, false, true, true, false]);
  });

  it('has a link key of 16 random bytes, never the same twice (decision 959)', () => {
    const keys = new Set(Array.from({ length: 200 }, newPageKey));

    expect(keys.size).toBe(200);

    for (const key of keys) {
      expect(key).toMatch(/^[\w-]{22}$/);
    }
  });

  it('keeps a QR image under the venue’s prefix and its page, waiting and published', () => {
    expect(qrUploadKey('org', 'page', 'up')).toBe('org/abroad/page/up');
    expect(qrImageKey('org', 'page', 'up')).toBe('org/abroad/page/up.webp');
  });

  it('lists waiting blessings first, oldest at the top, then the rest newest first', () => {
    const ordered = forTheHost([
      { id: 'shown-old', status: 'SHOWN' as const, createdAt: at(1) },
      { id: 'waiting-new', status: 'PENDING' as const, createdAt: at(5) },
      { id: 'hidden', status: 'HIDDEN' as const, createdAt: at(3) },
      { id: 'waiting-old', status: 'PENDING' as const, createdAt: at(2) },
    ]);

    expect(ordered.map(({ id }) => id)).toEqual([
      'waiting-old',
      'waiting-new',
      'hidden',
      'shown-old',
    ]);
  });
});
