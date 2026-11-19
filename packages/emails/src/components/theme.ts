import type { CSSProperties } from 'react';

/**
 * HeroUI's Netflix preset from `packages/ui/theme.css`, converted from OKLCH to hex, because mail
 * clients don't read OKLCH or CSS variables. Muted text is darker than the preset's, so it passes
 * AA on the light page as well as on white.
 */
export const COLORS = {
  /* The dark page sits below the header, so it is a step darker than it (doc 04). */
  stagePage: '#050505',
  stage: '#0f0f0f',
  stageSurface: '#1a1a1a',
  stageLine: '#2e2e2e',
  stageInk: '#fcfcfc',
  stageMuted: '#a0a0a0',
  page: '#f5f5f5',
  card: '#ffffff',
  panel: '#f5f5f5',
  ink: '#181818',
  muted: '#5c5c5c',
  line: '#e4e4e4',
  accent: '#e50914',
  onAccent: '#ffffff',
  success: '#237b35',
  warning: '#996b00',
  danger: '#b20710',
};

/**
 * The storefront's faces first, for a reader who has them, then each system's own. No web font is
 * linked (decision 811): a stylesheet from Google would tell it every reader's address in the
 * clients that fetch it, and Gmail and Outlook draw the fallback anyway.
 */
export const FONTS = {
  body: '"Space Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  display: 'Archivo, "Arial Black", "Helvetica Neue", Helvetica, Arial, sans-serif',
  mono: 'SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
};

export const CARD_PADDING = '32px';

export const text = {
  heading: {
    color: COLORS.ink,
    fontSize: '26px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
    lineHeight: '32px',
    margin: 0,
  },
  title: { color: COLORS.ink, fontSize: '18px', fontWeight: 700, lineHeight: '26px', margin: 0 },
  body: { color: COLORS.ink, fontSize: '16px', lineHeight: '24px', margin: 0 },
  small: { color: COLORS.muted, fontSize: '14px', lineHeight: '20px', margin: 0 },
  label: {
    color: COLORS.muted,
    fontSize: '12px',
    fontWeight: 700,
    letterSpacing: '0.08em',
    lineHeight: '16px',
    margin: 0,
    textTransform: 'uppercase',
  },
} satisfies Record<string, CSSProperties>;

/**
 * Inline styles do the work everywhere. These classes only matter to clients that read a style
 * block and support dark mode, such as Apple Mail, so the `!important` rules can win over them.
 */
export const CLASS = {
  page: 'ml-page',
  /** The header, hero and card together: one sheet, which dark mode gives an edge. */
  frame: 'ml-frame',
  header: 'ml-header',
  card: 'ml-card',
  ink: 'ml-ink',
  muted: 'ml-muted',
  rule: 'ml-rule',
  panel: 'ml-panel',
  secondary: 'ml-secondary',
  /** Text in the brand colour, and in the danger colour: each is re-tinted on the dark card. */
  accent: 'ml-accent',
  danger: 'ml-danger',
};

/** The lightest surface text sits on in dark mode: the panel, a step above the card. */
const DARK_TEXT_SURFACE = '#222222';
/** WCAG AA for the small text these are used at. */
const AA_TEXT = 4.5;

function channelLuminance(channel: number): number {
  const value = channel / 255;

  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminanceOf(hex: string): number {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((start) =>
    Number.parseInt(hex.slice(start, start + 2), 16),
  );

  return (
    0.2126 * channelLuminance(red) +
    0.7152 * channelLuminance(green) +
    0.0722 * channelLuminance(blue)
  );
}

/** WCAG 2's contrast ratio of two `#rrggbb` colours, from 1 to 21. */
export function contrastBetween(first: string, second: string): number {
  const [lighter = 0, darker = 0] = [luminanceOf(first), luminanceOf(second)].sort((a, b) => b - a);

  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * The colour itself, or the least tint of it towards white that reads at AA on the dark panel.
 * The brand colours were chosen to stand out from the dark page as a *shape* (3:1, WCAG 1.4.11),
 * which is not enough for words: the house red is 2.4:1 as text there. Mixing with white keeps the
 * hue, so a Violet organiser's eyebrow is still violet.
 */
export function readableOnDark(hex: string): string {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));

  for (let tint = 0; tint <= 1; tint += 0.05) {
    const mixed = channels
      .map((channel) => Math.round(channel + (255 - channel) * tint))
      .map((channel) => channel.toString(16).padStart(2, '0'))
      .join('');
    const candidate = `#${mixed}`;

    if (contrastBetween(candidate, DARK_TEXT_SURFACE) >= AA_TEXT) {
      return candidate;
    }
  }

  return '#ffffff';
}

/** The style block's dark-mode and narrow-screen rules, with this email's own brand colour. */
export const darkModeCss = (accent: string) => `
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media (prefers-color-scheme: dark) {
    .${CLASS.page}, .${CLASS.page} > table > tbody > tr > td { background-color: ${COLORS.stagePage} !important; }
    .${CLASS.frame} { border-color: ${COLORS.stageLine} !important; }
    .${CLASS.header} { background-color: ${COLORS.stage} !important; }
    .${CLASS.card} { background-color: ${COLORS.stageSurface} !important; }
    .${CLASS.ink} { color: ${COLORS.stageInk} !important; }
    .${CLASS.muted} { color: ${COLORS.stageMuted} !important; }
    .${CLASS.rule} { border-color: ${COLORS.stageLine} !important; }
    .${CLASS.panel} { background-color: #222222 !important; border-color: ${COLORS.stageLine} !important; }
    .${CLASS.secondary} { color: ${COLORS.stageInk} !important; border-color: ${COLORS.stageMuted} !important; }
    .${CLASS.accent} { color: ${readableOnDark(accent)} !important; }
    .${CLASS.danger} { color: ${readableOnDark(COLORS.danger)} !important; }
  }
  @media only screen and (max-width: 480px) {
    .ml-pad { padding-left: 20px !important; padding-right: 20px !important; }
    table.ml-pad { padding-left: 0 !important; padding-right: 0 !important; }
    table.ml-pad > tbody > tr > td { padding-left: 20px !important; padding-right: 20px !important; }
    .ml-hero-title { font-size: 28px !important; line-height: 32px !important; }
  }
`;
