import { BRAND_COLORS, type BrandColor, type BrandColorId } from '@mela/contracts';

/*
 * A brand colour's tints, worked out in OKLab as HeroUI's `color-mix(in oklab, …)` does and
 * written as plain RGB, which Reanimated can animate (decision 1080). Pure, so it's tested.
 */

type Lab = readonly [number, number, number];

export const BRAND_THEMES = ['light', 'dark'] as const;

export type Theme = (typeof BRAND_THEMES)[number];

/** The page's text in each theme, which the soft tint's words are mixed towards. */
const TEXT: Record<Theme, Lab> = { light: [0.2103, 0, 0], dark: [0.9911, 0, 0] };

/** The page's ground in each theme, for Android's tab pill under the tab in use. */
const GROUND: Record<Theme, Lab> = { light: [1, 0, 0], dark: [0.12, 0, 0] };

const WHITE: Lab = [1, 0, 0];

function labOf({ lightness, chroma, hue }: Pick<BrandColor, 'lightness' | 'chroma' | 'hue'>): Lab {
  const radians = (hue * Math.PI) / 180;

  return [lightness / 100, chroma * Math.cos(radians), chroma * Math.sin(radians)];
}

function mix(from: Lab, to: Lab, share: number): Lab {
  return [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
    from[2] + (to[2] - from[2]) * share,
  ];
}

/** OKLab to an sRGB channel, 0 to 255, by Björn Ottosson's published matrices. */
function rgbOf([lightness, a, b]: Lab): [number, number, number] {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];

  return linear.map((channel) => {
    const clamped = Math.min(1, Math.max(0, channel));
    const gamma = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;

    return Math.round(gamma * 255);
  }) as [number, number, number];
}

function css(lab: Lab, alpha = 1): string {
  const [red, green, blue] = rgbOf(lab);

  return alpha === 1
    ? `rgb(${String(red)}, ${String(green)}, ${String(blue)})`
    : `rgba(${String(red)}, ${String(green)}, ${String(blue)}, ${String(alpha)})`;
}

/** The variables an accent sets in one theme, as HeroUI Native's `theme.css` mixes them. */
export function accentVariables(id: BrandColorId, theme: Theme): Record<string, string> {
  const accent = labOf(BRAND_COLORS[id]);
  const solid = css(accent);

  return {
    '--accent': solid,
    '--focus': solid,
    '--color-accent': solid,
    '--color-focus': solid,
    '--color-accent-hover': css(mix(accent, WHITE, 0.1)),
    '--color-accent-soft': css(accent, 0.15),
    '--color-accent-soft-hover': css(accent, 0.2),
    '--color-accent-soft-foreground': css(mix(accent, TEXT[theme], 0.2)),
  };
}

/** The tab bar's tint and Android's pill under the tab in use, in a brand colour. */
export function tabColoursOf(id: BrandColorId, theme: Theme): { tint: string; indicator: string } {
  const accent = labOf(BRAND_COLORS[id]);

  return {
    tint: css(accent),
    indicator: css(mix(GROUND[theme], accent, theme === 'dark' ? 0.28 : 0.13)),
  };
}
