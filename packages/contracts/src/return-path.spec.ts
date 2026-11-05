import { describe, expect, it } from 'vitest';

import { safeReturnPath, switchLink } from './return-path.js';

describe('return paths', () => {
  it.each([
    ['/events/riverside-festival-2027', '/events/riverside-festival-2027'],
    ['/settings?tab=payouts', '/settings?tab=payouts'],
    ['/issues?issue=01a1', '/issues?issue=01a1'],
  ])('keeps a page in the dashboard: %s', (path, expected) => {
    expect(safeReturnPath(path)).toBe(expected);
  });

  it.each([
    ['another site', 'https://evil.example/'],
    ['a protocol-relative address', '//evil.example/'],
    ['a backslash trick', '/\\evil.example'],
    ['a script', 'javascript:alert(1)'],
    ['a line break', '/events\r\nSet-Cookie: x'],
    ['nothing', undefined],
    ['an empty value', ''],
    ['something far too long', `/${'a'.repeat(600)}`],
  ])('refuses %s', (_name, path) => {
    expect(safeReturnPath(path)).toBeNull();
  });

  it('links through the switch page, so the right organisation opens', () => {
    expect(
      switchLink(
        'https://dashboard.ticketpulse.com',
        '01a192fa-0f4c-73ba-961f-86e85963853b',
        '/settings?tab=payouts',
      ),
    ).toBe(
      'https://dashboard.ticketpulse.com/switch?org=01a192fa-0f4c-73ba-961f-86e85963853b&to=%2Fsettings%3Ftab%3Dpayouts',
    );
  });
});
