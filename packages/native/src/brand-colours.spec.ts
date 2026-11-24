import { BRAND_COLOR_IDS, BRAND_COLORS } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { accentVariables, tabColoursOf } from './brand-colours';

/** "rgb(229, 9, 20)" as its three channels. */
function channels(rgb: string): number[] {
  return [...rgb.matchAll(/\d+(\.\d+)?/g)].slice(0, 3).map(([value]) => Number(value));
}

function hexChannels(hex: string): number[] {
  return [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
}

describe('a brand colour on the phone (decision 1080)', () => {
  it('writes each brand colour as the RGB its published hex names, within a step of rounding', () => {
    for (const id of BRAND_COLOR_IDS) {
      const [red = 0, green = 0, blue = 0] = channels(
        accentVariables(id, 'light')['--accent'] ?? '',
      );
      const [hexRed = 0, hexGreen = 0, hexBlue = 0] = hexChannels(BRAND_COLORS[id].hex);

      expect(Math.abs(red - hexRed)).toBeLessThanOrEqual(2);
      expect(Math.abs(green - hexGreen)).toBeLessThanOrEqual(2);
      expect(Math.abs(blue - hexBlue)).toBeLessThanOrEqual(2);
    }
  });

  it('writes no colour Reanimated can’t animate: plain rgb() or rgba(), never color-mix or oklch', () => {
    for (const value of Object.values(accentVariables('ORANGE', 'dark'))) {
      expect(value).toMatch(/^rgba?\(/);
    }
  });

  it("tints the soft fill at 15% of the brand, and its words towards each theme's text", () => {
    const light = accentVariables('BLUE', 'light');
    const dark = accentVariables('BLUE', 'dark');

    expect(light['--color-accent-soft']).toMatch(/, 0\.15\)$/);
    expect(light['--color-accent-soft-foreground']).not.toBe(
      dark['--color-accent-soft-foreground'],
    );
  });

  it("gives Android's tab pill a pale tint in light and a deep one in dark", () => {
    const [lightRed = 0] = channels(tabColoursOf('RED', 'light').indicator);
    const [darkRed = 0] = channels(tabColoursOf('RED', 'dark').indicator);

    expect(lightRed).toBeGreaterThan(200);
    expect(darkRed).toBeLessThan(120);
  });
});
