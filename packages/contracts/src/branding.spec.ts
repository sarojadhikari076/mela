import { describe, expect, it } from 'vitest';

import {
  BRAND_COLORS,
  BRAND_COLOR_IDS,
  BRAND_FOREGROUND,
  brandColor,
  brandColorId,
  brandCss,
  DEFAULT_BRAND_COLOR,
  type BrandColor,
} from './branding.js';

/**
 * Doc 04 promises that no organiser can publish an unreadable page. These are the measurements
 * behind that promise, so a new colour, or a nudge to an old one, has to pass before it ships.
 *
 * OKLCH to sRGB is written out rather than pulled in, because `packages/contracts` depends on
 * nothing but Zod and this is twenty lines of arithmetic from the CSS Color 4 specification.
 */
type Row = readonly [number, number, number];

const OKLAB_TO_LMS: readonly Row[] = [
  [1, 0.3963377774, 0.2158037573],
  [1, -0.1055613458, -0.0638541728],
  [1, -0.0894841775, -1.291485548],
];

const LMS_TO_LINEAR_RGB: readonly Row[] = [
  [4.0767416621, -3.3077115913, 0.2309699292],
  [-1.2684380046, 2.6097574011, -0.3413193965],
  [-0.0041960863, -0.7034186147, 1.707614701],
];

const clamp = (value: number) => Math.min(1, Math.max(0, value));

type Oklch = { lightness: number; chroma: number; hue: number };

function linearRgb({ lightness, chroma, hue }: Oklch): number[] {
  const radians = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(radians);
  const b = chroma * Math.sin(radians);
  const lms = OKLAB_TO_LMS.map(([x, y, z]) => (x * lightness) / 100 + y * a + z * b).map(
    (value) => value ** 3,
  );

  return LMS_TO_LINEAR_RGB.map((row) =>
    row.reduce((sum, k, index) => sum + k * (lms[index] ?? 0), 0),
  );
}

/** WCAG relative luminance, which is the linear channels weighted and summed. */
function luminance(color: Oklch): number {
  const [red = 0, green = 0, blue = 0] = linearRgb(color).map(clamp);

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: Oklch, second: Oklch): number {
  const [brighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);

  return ((brighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05);
}

function hexOf(color: Oklch): string {
  const channels = linearRgb(color)
    .map(clamp)
    .map((value) => (value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055))
    .map((value) => Math.round(clamp(value) * 255));

  return `#${channels.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

/** The pages a brand colour has to sit on, from `packages/ui/theme.css`. */
const SURFACES = {
  'the light page': { lightness: 97.02, chroma: 0, hue: 27.99 },
  'a light card': { lightness: 100, chroma: 0, hue: 0 },
  'the dark page': { lightness: 12, chroma: 0, hue: 27.99 },
  'a dark card': { lightness: 21.03, chroma: 0, hue: 27.99 },
};

const TEXT_ON_BRAND = 4.5;
const CONTROL_ON_PAGE = 3;

describe('the brand palette', () => {
  const entries = BRAND_COLOR_IDS.map((id) => [id, BRAND_COLORS[id]] as const);

  it.each(entries)('%s has text on it that passes AA', (_id, color: BrandColor) => {
    expect(contrast(color, BRAND_FOREGROUND)).toBeGreaterThanOrEqual(TEXT_ON_BRAND);
  });

  it.each(entries)('%s stands out from every page it sits on', (_id, color: BrandColor) => {
    for (const surface of Object.values(SURFACES)) {
      expect(contrast(color, surface)).toBeGreaterThanOrEqual(CONTROL_ON_PAGE);
    }
  });

  it.each(entries)('%s writes the same colour in hex as in OKLCH', (_id, color: BrandColor) => {
    expect(hexOf(color)).toBe(color.hex);
  });

  it('has ten colours, each named once', () => {
    expect(BRAND_COLOR_IDS).toHaveLength(10);
    expect(new Set(entries.map(([, color]) => color.label)).size).toBe(10);
  });

  it('falls back to the house red for anything it does not know', () => {
    expect(brandColorId(null)).toBe(DEFAULT_BRAND_COLOR);
    expect(brandColorId('MAGENTA')).toBe(DEFAULT_BRAND_COLOR);
    expect(brandColor('TEAL').hex).toBe(BRAND_COLORS.TEAL.hex);
  });

  it('writes CSS the way the stylesheet spells it', () => {
    expect(brandCss(BRAND_COLORS.RED)).toBe('oklch(58.14% 0.2349 27.99)');
  });
});
