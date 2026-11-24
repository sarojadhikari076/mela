import type { Language } from '@mela/contracts';
import type { CSSProperties } from 'react';

/**
 * HeroUI's Netflix preset from `packages/ui/theme.css`, converted from OKLCH to hex, because mail
 * clients don't read OKLCH or CSS variables. Muted text is darker than the preset's, so it passes
 * AA on the panel as well as on white.
 *
 * Every email is one light page (decision 1086). Gmail on a phone inverts every colour in dark
 * mode and ignores our dark rules, so a dark band would come out light over a dark body; a light
 * page with dark words inverts into one clean dark email instead. The `dark` colours are for the
 * clients that do read the style block, such as Apple Mail.
 */
export const COLORS = {
  page: '#ffffff',
  panel: '#f5f5f5',
  ink: '#181818',
  muted: '#5c5c5c',
  line: '#e4e4e4',
  /** The ticket's tear, which has to show on the panel and not only on the page. */
  tear: '#d4d4d4',
  accent: '#e50914',
  onAccent: '#ffffff',
  success: '#237b35',
  warning: '#996b00',
  danger: '#b20710',
  /** The storefront's Stage, for a reader whose client turns dark mode on for us. */
  darkPage: '#0f0f0f',
  darkPanel: '#1c1c1c',
  darkLine: '#2e2e2e',
  darkInk: '#fcfcfc',
  darkMuted: '#a0a0a0',
};

/**
 * A callout's tone is its background, light and dark, and never a border: a coloured edge inside
 * a box inside the page is the nesting this frame removed. Red is the action colour, so a warning
 * is amber, not red. The words on a tint are always ink, which reads on every one of them.
 */
export const TONES = {
  neutral: { light: COLORS.panel, dark: COLORS.darkPanel },
  success: { light: '#edf6ef', dark: '#132219' },
  warning: { light: '#fbf3e1', dark: '#261f10' },
  danger: { light: '#fcedee', dark: '#2a1416' },
} as const;

export type Tone = keyof typeof TONES;

/**
 * The storefront's faces first, for a reader who has them, then each system's own. No web font is
 * linked (decision 811): a stylesheet from Google would tell it every reader's address in the
 * clients that fetch it, and Gmail and Outlook draw the fallback anyway. Declared once, on the
 * body, and inherited, so the stack isn't repeated in every element and the HTML stays small.
 */
export const FONTS = {
  body: '"Space Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  display: 'Archivo, "Arial Black", "Helvetica Neue", Helvetica, Arial, sans-serif',
  mono: 'SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace',
};

/**
 * The one column every email is set in. 560px less the gutters leaves a line of about 65
 * characters on a desktop, and on a phone the column is the screen, less the gutter.
 */
export const LAYOUT = {
  width: 560,
  gutter: '24px',
  /** The space either side of the hairline between two parts of an email. */
  section: '36px',
  radius: '8px',
  controlRadius: '6px',
};

/** The artwork and anything else that fills the column, in pixels, for `width` attributes. */
export const COLUMN_WIDTH = LAYOUT.width - 2 * Number.parseInt(LAYOUT.gutter, 10);

export const text = {
  /** The event's name, as the storefront's Stage sets it; the hero adds Archivo's width. */
  display: {
    color: COLORS.ink,
    fontFamily: FONTS.display,
    fontSize: '32px',
    fontWeight: 900,
    letterSpacing: '-0.01em',
    lineHeight: '36px',
    margin: 0,
    overflowWrap: 'anywhere',
    textTransform: 'uppercase',
  },
  heading: {
    color: COLORS.ink,
    fontSize: '26px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    lineHeight: '32px',
    margin: 0,
  },
  title: {
    color: COLORS.ink,
    fontSize: '19px',
    fontWeight: 700,
    letterSpacing: '-0.01em',
    lineHeight: '26px',
    margin: 0,
  },
  body: { color: COLORS.ink, fontSize: '16px', lineHeight: '26px', margin: 0 },
  small: { color: COLORS.muted, fontSize: '14px', lineHeight: '22px', margin: 0 },
  fine: { color: COLORS.muted, fontSize: '13px', lineHeight: '20px', margin: 0 },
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
 * The small label, in the reader's language. Devanagari joins its letters along a headline bar,
 * and tracking breaks the bar into pieces, so a Nepali label is set as written: no tracking, and
 * a step larger, because the script has no capitals to carry it.
 */
export function labelIn(language: Language): CSSProperties {
  return language === 'ne' ? { ...text.label, fontSize: '13px', letterSpacing: 0 } : text.label;
}

/**
 * Inline styles do the work everywhere, and the layout reads right with none of these: the Gmail
 * app with a non-Google account drops every style block. The classes only matter to clients that
 * read one, for a phone's layout and, in Apple Mail and others, for dark mode.
 */
export const CLASS = {
  page: 'ml-page',
  ink: 'ml-ink',
  muted: 'ml-muted',
  rule: 'ml-rule',
  tear: 'ml-tear',
  panel: 'ml-panel',
  secondary: 'ml-secondary',
  /** Text in the brand colour, and in the danger colour: each is re-tinted on the dark page. */
  accent: 'ml-accent',
  danger: 'ml-danger',
  /** A callout's background, by tone. */
  tone: (tone: Tone) => `ml-tone-${tone}`,
  /** On a phone: the event's name and the heading a size down, and the button full width. */
  display: 'ml-display',
  heading: 'ml-heading',
  button: 'ml-button',
  /** A fact's label and value, side by side on a desktop and one over the other on a phone. */
  factLabel: 'ml-fact-label',
  factValue: 'ml-fact-value',
};

/** The lightest surface text sits on in dark mode, with some to spare. */
export const DARK_TEXT_SURFACE = '#222222';
/** WCAG AA for the small text these are used at. */
const AA_TEXT = 4.5;

function channelLuminance(channel: number): number {
  const value = channel / 255;

  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** WCAG 2's relative luminance of a `#rrggbb` colour, from 0 for black to 1 for white. */
export function luminanceOf(hex: string): number {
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
 * The colour itself, or the least tint of it towards white that reads at AA on a dark surface.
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

/**
 * A phone's rules, in the block Gmail reads. Only class selectors and a lowercase `max-width`,
 * because one rule Gmail doesn't accept throws away the whole block.
 */
export const phoneCss = `
  @media only screen and (max-width: 480px) {
    .${CLASS.display} { font-size: 26px !important; line-height: 30px !important; }
    .${CLASS.heading} { font-size: 23px !important; line-height: 29px !important; }
    .${CLASS.button} { display: block !important; }
    .${CLASS.factLabel} { display: block !important; width: 100% !important; padding: 12px 0 0 !important; }
    .${CLASS.factValue} { display: block !important; width: 100% !important; padding: 2px 0 12px !important; }
  }
`;

/**
 * Dark mode, with this email's own brand colour, in a block of its own: Gmail drops a
 * `prefers-color-scheme` query, and keeping it apart means the phone's rules never go with it.
 */
export const darkModeCss = (accent: string) => `
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media (prefers-color-scheme: dark) {
    .${CLASS.page}, .${CLASS.page} > table > tbody > tr > td { background-color: ${COLORS.darkPage} !important; }
    .${CLASS.ink} { color: ${COLORS.darkInk} !important; }
    .${CLASS.muted} { color: ${COLORS.darkMuted} !important; }
    .${CLASS.rule} { border-color: ${COLORS.darkLine} !important; }
    .${CLASS.tear} { border-color: #3a3a3a !important; }
    .${CLASS.panel} { background-color: ${COLORS.darkPanel} !important; }
    ${(Object.keys(TONES) as Tone[])
      .map((tone) => `.${CLASS.tone(tone)} { background-color: ${TONES[tone].dark} !important; }`)
      .join('\n    ')}
    .${CLASS.secondary} { color: ${COLORS.darkInk} !important; border-color: ${COLORS.darkMuted} !important; }
    .${CLASS.accent} { color: ${readableOnDark(accent)} !important; }
    .${CLASS.danger} { color: ${readableOnDark(COLORS.danger)} !important; }
  }
`;
