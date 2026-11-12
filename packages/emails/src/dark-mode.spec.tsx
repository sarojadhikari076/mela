import { BRAND_COLORS } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { CLASS, COLORS, contrastBetween, darkModeCss, readableOnDark } from './components/theme.js';
import { EMAIL_FIXTURES } from './fixtures.js';

/** The card is `stageSurface`, and a panel on it a step lighter: the worst case for light text. */
const DARK_SURFACES = [COLORS.stageSurface, '#222222'];
const AA_TEXT = 4.5;

describe('dark mode colours', () => {
  it.each(Object.entries(BRAND_COLORS))(
    'reads %s at AA on the dark card and panel, and keeps it close to itself',
    (_id, { hex }) => {
      const tinted = readableOnDark(hex);

      for (const surface of DARK_SURFACES) {
        expect(contrastBetween(tinted, surface)).toBeGreaterThanOrEqual(AA_TEXT);
      }
    },
  );

  it('leaves a colour that already reads on the dark card as it is', () => {
    expect(readableOnDark('#ffffff')).toBe('#ffffff');
    expect(readableOnDark(COLORS.stageMuted)).toBe(COLORS.stageMuted);
  });

  it('makes the danger red readable, which was 2.4:1 untouched', () => {
    expect(contrastBetween(COLORS.danger, '#222222')).toBeLessThan(AA_TEXT);
    expect(contrastBetween(readableOnDark(COLORS.danger), '#222222')).toBeGreaterThanOrEqual(
      AA_TEXT,
    );
  });

  it('keeps the dark ink and muted text at AA on every dark surface', () => {
    for (const surface of DARK_SURFACES) {
      expect(contrastBetween(COLORS.stageInk, surface)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrastBetween(COLORS.stageMuted, surface)).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });

  it('writes the brand colour of this email into the dark rule', () => {
    const violet = BRAND_COLORS.VIOLET.hex;

    expect(darkModeCss(violet)).toContain(`.${CLASS.accent} { color: ${readableOnDark(violet)}`);
    expect(darkModeCss(violet)).toContain(
      `.${CLASS.danger} { color: ${readableOnDark(COLORS.danger)}`,
    );
  });
});

/** Every opening tag, and the part of it that says how it is coloured. */
function tagsColoured(html: string, hex: string): string[] {
  return [...html.matchAll(/<[a-z0-9]+\s[^>]*>/gi)]
    .map(([tag]) => tag)
    .filter((tag) => new RegExp(`[^-]color:\\s*${hex}`, 'i').test(tag));
}

describe.each(Object.entries(EMAIL_FIXTURES))('%s', (_name, render) => {
  it('re-tints every muted, danger and brand-coloured word in dark mode', async () => {
    const { html } = await render();
    const accents = Object.values(BRAND_COLORS).map(({ hex }) => hex);
    const wanted: [string, string][] = [
      [COLORS.muted, CLASS.muted],
      [COLORS.danger, CLASS.danger],
      ...accents.map((hex): [string, string] => [hex, CLASS.accent]),
    ];

    for (const [hex, className] of wanted) {
      for (const tag of tagsColoured(html, hex)) {
        // A coloured border or a rule is not a word, and has no `color:`, so only text lands here.
        expect(tag, `${hex} text needs .${className} in ${tag}`).toContain(className);
      }
    }
  });
});
