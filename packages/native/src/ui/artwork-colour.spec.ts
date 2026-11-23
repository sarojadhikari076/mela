import { describe, expect, it } from 'vitest';

import { oklchHex } from './artwork-colour';

describe('oklchHex', () => {
  it('turns OKLCH into the hex the storefront’s browser would paint', () => {
    expect(oklchHex({ lightness: 1, chroma: 0, hue: 0 })).toBe('#ffffff');
    expect(oklchHex({ lightness: 0, chroma: 0, hue: 0 })).toBe('#000000');
    // CSS Color 4's own example: pure sRGB red.
    expect(oklchHex({ lightness: 0.627_955, chroma: 0.257_683, hue: 29.2339 })).toBe('#ff0000');
  });

  it('keeps a colour outside sRGB inside it, rather than wrapping round', () => {
    expect(oklchHex({ lightness: 0.9, chroma: 0.4, hue: 140 })).toMatch(/^#[0-9a-f]{6}$/);
  });
});
