import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { BRAND_COLORS, BRAND_COLOR_IDS, brandCss } from '@ticketpulse/contracts';
import { describe, expect, it } from 'vitest';

/**
 * The palette is data in `packages/contracts`, but a browser reads it as CSS, so the two have to
 * agree. Nothing generates one from the other — a stylesheet written by a build step is a
 * stylesheet nobody reads — so this checks them instead. A colour added to the list without a
 * block here would silently leave that organiser on the house red.
 */
const THEME = readFileSync(fileURLToPath(new URL('../theme.css', import.meta.url)), 'utf8');

/** The accent family HeroUI derives on `:root`, which a branded subtree has to derive again. */
const DERIVED = [
  '--accent-foreground',
  '--focus',
  '--accent-hover',
  '--accent-soft',
  '--accent-soft-foreground',
  '--accent-soft-hover',
];

describe('the brand theme in theme.css', () => {
  it.each(BRAND_COLOR_IDS)('writes %s exactly as the palette does', (id) => {
    expect(THEME).toContain(
      `[data-brand='${id}'] {\n  --accent: ${brandCss(BRAND_COLORS[id])};\n}`,
    );
  });

  it('has a block for every colour and no others', () => {
    const blocks = [...THEME.matchAll(/\[data-brand='([A-Z]+)']/g)].map(([, id]) => id);

    expect(new Set(blocks)).toEqual(new Set(BRAND_COLOR_IDS));
  });

  it('derives the whole accent family inside the branded subtree', () => {
    const scope = THEME.slice(THEME.indexOf('[data-brand] {'), THEME.indexOf("[data-brand='RED']"));

    for (const token of DERIVED) {
      expect(scope).toContain(`${token}:`);
    }
  });

  it('gives dark pages their own soft mixes, as the preset does', () => {
    expect(THEME).toContain('.dark [data-brand],\n[data-brand].dark {');
  });
});
