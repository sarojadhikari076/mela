import { describe, expect, it } from 'vitest';

import { suggestEmail } from './email-suggestion.js';

describe('suggestEmail', () => {
  it.each([
    ['ada@gmial.com', 'ada@gmail.com'],
    ['ada@gmail.con', 'ada@gmail.com'],
    ['ada@hotmial.co.uk', 'ada@hotmail.co.uk'],
    ['Ada@Outlok.com', 'ada@outlook.com'],
  ])('corrects %s', (typed, expected) => {
    expect(suggestEmail(typed)).toBe(expected);
  });

  it.each(['gmx.com', 'mail.com', 'msn.com', 'mac.com', 'ymail.com', 'proton.me'])(
    'leaves a real provider, %s, alone',
    (domain) => {
      expect(suggestEmail(`ada@${domain}`)).toBeNull();
    },
  );

  it('still corrects a slip on a common provider', () => {
    expect(suggestEmail('ada@gmial.com')).toBe('ada@gmail.com');
  });

  it.each(['ada@gmail.com', 'ada@riverside-events.co.uk', 'not an email', 'ada@', '@gmail.com'])(
    'leaves %s alone',
    (typed) => {
      expect(suggestEmail(typed)).toBeNull();
    },
  );
});
