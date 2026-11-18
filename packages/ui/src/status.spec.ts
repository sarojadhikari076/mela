import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { STATUS_TONES, TONE_COLORS } from './status.js';

/**
 * A status chip's word on its soft fill, measured on every surface it sits on, in both themes.
 * The tokens are read from `theme.css`; the mixes are HeroUI 3.2.7's own (`themes/default/variables.css`).
 */
const THEME = readFileSync(fileURLToPath(new URL('../theme.css', import.meta.url)), 'utf8');

type Lab = { l: number; a: number; b: number };
type Rgb = readonly [number, number, number];

function block(selector: string, nth = 0): string {
  const parts = THEME.split(`\n${selector} {\n`);
  const body = parts[nth + 1] ?? '';

  return body.slice(0, body.indexOf('\n}'));
}

function tokensOf(...blocks: string[]): Map<string, Lab> {
  const tokens = new Map<string, Lab>();

  for (const text of blocks) {
    for (const found of text.matchAll(/--([\w-]+): oklch\(([\d.]+)(%?) ([\d.]+) ([\d.]+)\)/g)) {
      const [, name = '', lightness = '0', percent, chroma = '0', hue = '0'] = found;
      const radians = (Number(hue) * Math.PI) / 180;

      tokens.set(name, {
        l: Number(lightness) / (percent ? 100 : 1),
        a: Number(chroma) * Math.cos(radians),
        b: Number(chroma) * Math.sin(radians),
      });
    }
  }

  return tokens;
}

/** OKLab to gamma-encoded sRGB, after Björn Ottosson's reference code. */
function srgb({ l, a, b }: Lab): Rgb {
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const encode = (linear: number) => {
    const value = Math.min(1, Math.max(0, linear));

    return value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
  };

  return [
    encode(4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short),
    encode(-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short),
    encode(-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short),
  ];
}

/** `color-mix(in oklab, first p, second q)`, with the weights normalised as CSS does. */
function mix(first: Lab, p: number, second: Lab, q: number): Lab {
  const share = p / (p + q);

  return {
    l: first.l * share + second.l * (1 - share),
    a: first.a * share + second.a * (1 - share),
    b: first.b * share + second.b * (1 - share),
  };
}

/** `color-mix(in oklab, colour p, transparent)` painted over `ground`, as a browser composites it. */
function over(color: Lab, alpha: number, ground: Lab): Rgb {
  const top = srgb(color);
  const bottom = srgb(ground);

  return [0, 1, 2].map((i) => (top[i] ?? 0) * alpha + (bottom[i] ?? 0) * (1 - alpha)) as never;
}

function luminance(rgb: Rgb): number {
  const [red, green, blue] = rgb.map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  ) as unknown as Rgb;

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function ratio(first: Rgb, second: Rgb): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((x, y) => y - x);

  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

type Soft = { fill: number; text: number; foreground: number };

/** HeroUI's soft mixes: the fill's share of transparent, the text's share against `--foreground`. */
const SOFT: Record<'light' | 'dark', Record<'success' | 'warning' | 'danger', Soft>> = {
  light: {
    success: { fill: 0.15, text: 80, foreground: 60 },
    warning: { fill: 0.15, text: 80, foreground: 70 },
    danger: { fill: 0.15, text: 70, foreground: 40 },
  },
  dark: {
    success: { fill: 0.12, text: 80, foreground: 30 },
    warning: { fill: 0.12, text: 80, foreground: 30 },
    danger: { fill: 0.15, text: 80, foreground: 30 },
  },
};

const THEMES = {
  light: tokensOf(block(':root'), block(':root:not(.dark)')),
  dark: tokensOf(block('.dark'), block('.dark', 1)),
};

function token(tokens: Map<string, Lab>, name: string): Lab {
  const value = tokens.get(name);

  if (!value) {
    throw new Error(`theme.css has no --${name}`);
  }

  return value;
}

const CASES = (['light', 'dark'] as const).flatMap((theme) =>
  (['surface', 'background'] as const).flatMap((ground) =>
    Object.values(TONE_COLORS).map((color) => [theme, ground, color] as const),
  ),
);

describe('status tones', () => {
  it('never use the accent', () => {
    expect(Object.values(TONE_COLORS)).not.toContain('accent');
  });

  it('give every domain status one of the four tones', () => {
    for (const statuses of Object.values(STATUS_TONES)) {
      for (const tone of Object.values(statuses)) {
        expect(Object.keys(TONE_COLORS)).toContain(tone);
      }
    }
  });

  it.each(CASES)('%s: a %s chip on --%s reads at 4.5:1', (theme, ground, color) => {
    const tokens = THEMES[theme];
    const page = token(tokens, ground);

    if (color === 'default') {
      const fill = over(token(tokens, 'default'), 0.5, page);

      expect(ratio(srgb(token(tokens, 'default-foreground')), fill)).toBeGreaterThanOrEqual(4.5);
      return;
    }

    const soft = SOFT[theme][color];
    const fill = over(token(tokens, color), soft.fill, page);
    const text = mix(token(tokens, color), soft.text, token(tokens, 'foreground'), soft.foreground);

    expect(ratio(srgb(text), fill)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(['light', 'dark'] as const)('%s: a chip over media reads at 4.5:1', (theme) => {
    const tokens = THEMES[theme];

    expect(
      ratio(srgb(token(tokens, 'foreground')), srgb(token(tokens, 'background'))),
    ).toBeGreaterThanOrEqual(4.5);
  });
});
