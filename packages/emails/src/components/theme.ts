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

/** Archivo and Space Grotesk, as on the storefront, where a client loads web fonts. */
export const FONT_STYLESHEET =
  'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@125,800;125,900&family=Space+Grotesk:wght@400;500;700&display=swap';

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
};

export const DARK_MODE_CSS = `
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
  }
  @media only screen and (max-width: 480px) {
    .ml-pad { padding-left: 20px !important; padding-right: 20px !important; }
    table.ml-pad { padding-left: 0 !important; padding-right: 0 !important; }
    table.ml-pad > tbody > tr > td { padding-left: 20px !important; padding-right: 20px !important; }
    .ml-hero-title { font-size: 28px !important; line-height: 32px !important; }
  }
`;
