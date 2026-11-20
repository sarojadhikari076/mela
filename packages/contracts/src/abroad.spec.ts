import { describe, expect, it } from 'vitest';

import { abroadSettingsInputSchema, blessingInputSchema, streamUrlOf } from './abroad.js';

describe('a family’s stream link (decision 960)', () => {
  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://m.youtube.com/live/abc',
    'https://www.facebook.com/shrestha.family/videos/123',
    'https://fb.watch/abc123/',
    ' https://YouTube.com/live/abc ',
  ])('takes %j', (link) => {
    expect(streamUrlOf(link)).not.toBeNull();
  });

  it.each([
    'http://www.youtube.com/watch?v=x',
    'https://youtube.com.example.com/live',
    'https://example.com/youtube.com',
    'https://user:pass@www.youtube.com/live',
    'javascript:alert(1)',
    'youtube.com/live/abc',
    '',
  ])('refuses %j', (link) => {
    expect(streamUrlOf(link)).toBeNull();
  });

  it('is saved as the address it parsed to, or nothing for a blank field', () => {
    expect(abroadSettingsInputSchema.parse({ isOpen: true, streamUrl: '', sagunNote: '' })).toEqual(
      { isOpen: true, streamUrl: null, sagunNote: null },
    );
    expect(
      abroadSettingsInputSchema.safeParse({
        isOpen: true,
        streamUrl: 'https://vimeo.com/1',
        sagunNote: null,
      }).success,
    ).toBe(false);
  });
});

describe('a blessing (decision 961)', () => {
  it('takes a name and a few lines, trimmed', () => {
    expect(
      blessingInputSchema.parse({ name: ' Asha ', message: ' Badhai!\r\nFrom Tokyo ' }),
    ).toEqual({ name: 'Asha', message: 'Badhai!\nFrom Tokyo' });
  });

  it('refuses an empty one, a long one and control characters', () => {
    const refused = [
      { name: '', message: 'Badhai' },
      { name: 'Asha', message: '   ' },
      { name: 'Asha', message: 'x'.repeat(301) },
      { name: 'Asha', message: 'Badhai‮evil' },
      { name: 'A\nsha', message: 'Badhai' },
    ];

    expect(refused.map((input) => blessingInputSchema.safeParse(input).success)).toEqual([
      false,
      false,
      false,
      false,
      false,
    ]);
  });
});
