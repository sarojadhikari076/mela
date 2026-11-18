import { describe, expect, it } from 'vitest';

import { readableCode } from './ids.js';

describe('readableCode', () => {
  it('reads the random end of a UUIDv7, not its timestamp', () => {
    expect(readableCode('01a1eb25-ac47-7589-bca8-88a09c6f340c')).toBe('9C6F340C');
    expect(readableCode('01a1eb25-5c08-73ea-9724-c338fffc4fa9')).toBe('FFFC4FA9');
  });
});
