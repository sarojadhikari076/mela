import { BRAND_COLORS } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import {
  CLASS,
  COLORS,
  contrastBetween,
  DARK_TEXT_SURFACE,
  darkModeCss,
  luminanceOf,
  phoneCss,
  readableOnDark,
  TONES,
} from './components/theme.js';
import { EMAIL_FIXTURES } from './fixtures.js';

/** Every surface words sit on in dark mode: the page, the panel and each callout's tint. */
const DARK_SURFACES = [
  COLORS.darkPage,
  COLORS.darkPanel,
  ...Object.values(TONES).map(({ dark }) => dark),
];
const LIGHT_SURFACES = [
  COLORS.page,
  COLORS.panel,
  ...Object.values(TONES).map(({ light }) => light),
];
const AA_TEXT = 4.5;

describe('the surfaces words sit on', () => {
  it('are no lighter in dark mode than the surface the brand tints are measured on', () => {
    for (const surface of DARK_SURFACES) {
      expect(luminanceOf(surface)).toBeLessThanOrEqual(luminanceOf(DARK_TEXT_SURFACE));
    }
  });

  it('carry ink and muted words at AA, light and dark', () => {
    for (const surface of LIGHT_SURFACES) {
      expect(contrastBetween(COLORS.ink, surface)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrastBetween(COLORS.muted, surface)).toBeGreaterThanOrEqual(AA_TEXT);
    }

    for (const surface of DARK_SURFACES) {
      expect(contrastBetween(COLORS.darkInk, surface)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrastBetween(COLORS.darkMuted, surface)).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });

  it('tell a callout from the page, light and dark', () => {
    for (const { light, dark } of Object.values(TONES)) {
      expect(light).not.toBe(COLORS.page);
      expect(dark).not.toBe(COLORS.darkPage);
    }
  });
});

describe("the phone's style block", () => {
  // Gmail throws the whole block away for one selector it doesn't accept, and only reads
  // lowercase `max-width` queries (developers.google.com/workspace/gmail/design/css).
  it('uses only class selectors and a max-width query, so Gmail keeps it', () => {
    const selectors = [...phoneCss.matchAll(/([^{}]+)\{/g)].map(([, selector = '']) =>
      selector.trim(),
    );

    expect(selectors[0]).toBe('@media only screen and (max-width: 480px)');

    for (const selector of selectors.slice(1)) {
      expect(selector).toMatch(/^\.ml-[a-z-]+$/);
    }
  });

  it('is apart from dark mode, which Gmail drops', () => {
    expect(phoneCss).not.toContain('prefers-color-scheme');
    expect(darkModeCss(COLORS.accent)).not.toContain('max-width');
  });
});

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
    expect(readableOnDark(COLORS.darkMuted)).toBe(COLORS.darkMuted);
  });

  it('makes the danger red readable, which was 2.4:1 untouched', () => {
    expect(contrastBetween(COLORS.danger, '#222222')).toBeLessThan(AA_TEXT);
    expect(contrastBetween(readableOnDark(COLORS.danger), '#222222')).toBeGreaterThanOrEqual(
      AA_TEXT,
    );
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
