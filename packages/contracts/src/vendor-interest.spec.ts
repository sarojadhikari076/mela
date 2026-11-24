import { describe, expect, it } from 'vitest';

import { createVendorInterestSchema } from './vendor-interest.js';

const VENDOR = {
  name: 'Ram Shrestha',
  phone: '+977 984-1234567',
  categories: ['PHOTO_VIDEO'],
  area: 'LALITPUR',
};

describe('a vendor joining the waitlist (decision 1104)', () => {
  it('fills what was left out and keeps the number without its punctuation', () => {
    expect(createVendorInterestSchema.parse(VENDOR)).toEqual({
      ...VENDOR,
      phone: '+9779841234567',
      business: '',
      email: '',
      town: '',
      link: '',
      note: '',
      source: 'WEB',
      website: '',
    });
  });

  it('names each service once, however often it was ticked', () => {
    const parsed = createVendorInterestSchema.parse({
      ...VENDOR,
      categories: ['PHOTO_VIDEO', 'MAKEUP_MEHENDI', 'PHOTO_VIDEO'],
    });

    expect(parsed.categories).toEqual(['PHOTO_VIDEO', 'MAKEUP_MEHENDI']);
  });

  it('asks for at least one service and a place', () => {
    expect(createVendorInterestSchema.safeParse({ ...VENDOR, categories: [] }).success).toBe(false);
    expect(createVendorInterestSchema.safeParse({ ...VENDOR, area: 'POKHARA' }).success).toBe(
      false,
    );
  });

  it('asks for the town when the vendor is based outside the Valley', () => {
    const outside = createVendorInterestSchema.safeParse({ ...VENDOR, area: 'ELSEWHERE' });

    expect(outside.success).toBe(false);
    expect(outside.error?.issues.map(({ path }) => path)).toEqual([['town']]);
    expect(
      createVendorInterestSchema.safeParse({ ...VENDOR, area: 'ELSEWHERE', town: 'Pokhara' })
        .success,
    ).toBe(true);
  });

  it.each([
    ['facebook.com/ramstudio', 'https://facebook.com/ramstudio'],
    ['https://www.instagram.com/ram.studio/', 'https://www.instagram.com/ram.studio/'],
    [' http://ramstudio.com.np ', 'http://ramstudio.com.np'],
  ])('takes %j as a link to their work', (link, saved) => {
    expect(createVendorInterestSchema.parse({ ...VENDOR, link }).link).toBe(saved);
  });

  it.each(['javascript:alert(1)', 'ftp://ramstudio.com', 'not a link', 'https://localhost'])(
    'refuses %j as a link',
    (link) => {
      expect(createVendorInterestSchema.safeParse({ ...VENDOR, link }).success).toBe(false);
    },
  );

  it('refuses a field it doesn’t know, as every input schema does (decision 551)', () => {
    expect(createVendorInterestSchema.safeParse({ ...VENDOR, role: 'ADMIN' }).success).toBe(false);
  });
});
