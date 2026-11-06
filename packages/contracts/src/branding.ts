import { z } from 'zod';

/**
 * An organiser's brand colour: the one choice they make about how TicketPulse looks for them.
 *
 * Ten colours, not a colour picker, because a free hex is a promise we can't keep. Each was
 * chosen in OKLCH at a lightness where white text on it passes WCAG AA (4.5:1), and where the
 * colour itself stands out from both the light and the dark page by at least 3:1, which is what
 * WCAG 1.4.11 asks of a control. `branding.spec.ts` measures all three for every colour, so no
 * edit here can quietly publish an unreadable page.
 *
 * The numbers live here, in the leaf every app depends on, because one colour has to reach three
 * places that can't share a stylesheet: `packages/ui/theme.css` writes it as OKLCH for the
 * browser, `packages/emails` writes it as hex for mail clients, and the dashboard's picker shows
 * it as a swatch. `brand-theme.spec.ts` in `packages/ui` checks the stylesheet against this list.
 */
export const BRAND_COLOR_IDS = [
  'RED',
  'ORANGE',
  'AMBER',
  'GREEN',
  'TEAL',
  'BLUE',
  'INDIGO',
  'VIOLET',
  'PINK',
  'SLATE',
] as const;

export type BrandColorId = (typeof BRAND_COLOR_IDS)[number];

export const brandColorSchema = z.enum(BRAND_COLOR_IDS);

export type BrandColor = {
  label: string;
  /** OKLCH, as a percentage, a chroma and degrees. */
  lightness: number;
  chroma: number;
  hue: number;
  /** The same colour for anything that can't read OKLCH, such as email. */
  hex: string;
};

export const BRAND_COLORS: Record<BrandColorId, BrandColor> = {
  RED: { label: 'Red', lightness: 58.14, chroma: 0.2349, hue: 27.99, hex: '#e50914' },
  ORANGE: { label: 'Orange', lightness: 57.25, chroma: 0.16, hue: 46, hex: '#c15202' },
  AMBER: { label: 'Amber', lightness: 56.5, chroma: 0.1225, hue: 70, hex: '#a36700' },
  GREEN: { label: 'Green', lightness: 54.25, chroma: 0.1425, hue: 150, hex: '#14853f' },
  TEAL: { label: 'Teal', lightness: 54.75, chroma: 0.0925, hue: 193, hex: '#078180' },
  BLUE: { label: 'Blue', lightness: 55.75, chroma: 0.15, hue: 250, hex: '#1476c7' },
  INDIGO: { label: 'Indigo', lightness: 57.5, chroma: 0.21, hue: 280, hex: '#675fef' },
  VIOLET: { label: 'Violet', lightness: 58.75, chroma: 0.23, hue: 310, hex: '#a643df' },
  PINK: { label: 'Pink', lightness: 58.75, chroma: 0.22, hue: 352, hex: '#d4288a' },
  SLATE: { label: 'Slate', lightness: 55.75, chroma: 0.035, hue: 255, hex: '#667588' },
};

/** TicketPulse's own red. An organiser who never chooses keeps the house colour. */
export const DEFAULT_BRAND_COLOR: BrandColorId = 'RED';

/** Text on the brand colour, in every theme: the preset's `--accent-foreground`. */
export const BRAND_FOREGROUND = { lightness: 99.11, chroma: 0, hue: 0 };

const isBrandColorId = (id: string): id is BrandColorId =>
  (BRAND_COLOR_IDS as readonly string[]).includes(id);

/** What an organisation picked, falling back to the house red for anything unrecognised. */
export function brandColorId(id: string | null | undefined): BrandColorId {
  return id && isBrandColorId(id) ? id : DEFAULT_BRAND_COLOR;
}

/** The colour itself, for a swatch or an email. */
export function brandColor(id: string | null | undefined): BrandColor {
  return BRAND_COLORS[brandColorId(id)];
}

/**
 * How a colour is written in CSS, which is also exactly what `theme.css` has to contain. Numbers
 * are written as short as they go, because Prettier normalises the stylesheet that way and the
 * two have to match character for character for `brand-theme.spec.ts` to mean anything.
 */
export function brandCss({ lightness, chroma, hue }: Omit<BrandColor, 'label' | 'hex'>): string {
  return `oklch(${String(lightness)}% ${String(chroma)} ${String(hue)})`;
}
