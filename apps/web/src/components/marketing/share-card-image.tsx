import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { BRAND_COLORS } from '@mela/contracts';
import { CanopyMark, LOCKUP } from '@mela/ui';
import { ImageResponse } from 'next/og';

import { SITE_NAME, siteUrl } from '../../lib/site';
import { firstSentence } from '../../lib/text-layout';
import { fitText, setText, type SetText, type Typeface, type TypeStyle } from '../../lib/typeset';

/** A page's words for its card. The home page's hero has no eyebrow, so its card has none. */
export type CardWords = { eyebrow?: string; heading: string; lead: string };

type Size = { width: number; height: number };

/** The card's frame, in pixels: its margins, the red band along the foot, and the gaps. */
const FRAME = { side: 72, top: 60, bottom: 72, band: 14, belowMark: 40 };
const GAP = { eyebrow: 28, heading: 32 };

/** The lockup's own proportions (`LOCKUP` in `@mela/ui`), at the wordmark's size. */
const WORDMARK_SIZE = 46;
const MARK = Math.round(WORDMARK_SIZE * LOCKUP.mark);

/** `theme.css`'s dark Stage colours, in hex as the viewport's `themeColor` has them. */
const COLORS = {
  ground: '#0a0a0a',
  foreground: '#fcfcfc',
  muted: '#a0a0a0',
  accent: BRAND_COLORS.RED.hex,
};

/** The page's own glow, warm at the top right, where the hero field burns. */
const GLOW = `radial-gradient(circle at 92% 0%, ${COLORS.accent}66, ${COLORS.accent}00 62%)`;

/** Largest first. Three lines at most, in whatever height the rest of the card leaves. */
const HEADING_SIZES = [104, 96, 88, 80, 72, 64, 56, 48];
const LEAD_SIZES = [32, 30, 28];

/**
 * Lines of Devanagari need room for the marks above and below them, where capitals need none,
 * so a Nepali headline is set looser than the page's 0.95.
 */
const HEADING_LEADING: Record<string, number> = { ne: 1.2 };

/**
 * The pages' own fonts, as files, because `next/og` can't use `next/font`: Google Fonts' variable
 * files, unmodified (`src/app/fonts/README.md`). Read once, when the first card is drawn.
 */
const FONTS = path.join(process.cwd(), 'src/app/fonts');

const fontFile = async (file: string) => new Uint8Array(await readFile(path.join(FONTS, file)));

/** As Stage sets each part of a page, with Devanagari behind each for the letters it lacks. */
async function loadStyles() {
  const [archivo, devanagari, grotesk] = await Promise.all([
    fontFile('archivo/Archivo.ttf'),
    fontFile('noto-sans-devanagari/NotoSansDevanagari.ttf'),
    fontFile('space-grotesk/SpaceGrotesk.ttf'),
  ]);
  const latin = (data: Uint8Array, axes: Typeface['axes']): Typeface => ({ data, axes });
  const nepali = (wght: number): Typeface => ({ data: devanagari, axes: { wght }, joined: true });
  const body = [latin(grotesk, { wght: 400 }), nepali(400)];

  return {
    heading: {
      faces: [latin(archivo, { wdth: 125, wght: 600 }), nepali(600)],
      leading: 0.95,
      tracking: -0.025,
      uppercase: true,
    } satisfies Omit<TypeStyle, 'size'>,
    eyebrow: {
      faces: [latin(grotesk, { wght: 600 }), nepali(600)],
      size: 22,
      leading: 1.4,
      tracking: 0.14,
      uppercase: true,
    } satisfies TypeStyle,
    lead: { faces: body, leading: 1.4 } satisfies Omit<TypeStyle, 'size'>,
    address: { faces: body, size: 24, leading: 1 } satisfies TypeStyle,
    wordmark: {
      faces: [latin(grotesk, { wght: 700 })],
      size: WORDMARK_SIZE,
      leading: 1,
      tracking: -0.025,
    } satisfies TypeStyle,
  };
}

let styles: ReturnType<typeof loadStyles> | undefined;

export type WordsProps = { set: SetText; color: string; lift?: number };

/** Set text, as Satori paints it: an SVG framing the ink. */
function Words({ set, color, lift = 0 }: WordsProps) {
  return (
    <svg
      height={set.height}
      style={{ marginBottom: lift }}
      viewBox={`0 ${set.top} ${set.width} ${set.height}`}
      width={set.width}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d={set.path} fill={color} />
    </svg>
  );
}

/**
 * The card: Stage's dark ground and red, the wordmark and the site's address, then the page's
 * eyebrow if it has one, its headline as large as the room allows, and the first sentence of its
 * lead.
 */
export async function drawShareCard(words: CardWords, locale: string, size: Size) {
  styles ??= loadStyles();

  const style = await styles;
  const box = { width: size.width - 2 * FRAME.side, language: locale };
  const sentence = firstSentence(words.lead, locale);
  const leadBox = { ...box, maxLines: 2 };
  const lead =
    fitText(sentence, style.lead, LEAD_SIZES, leadBox) ??
    setText(sentence, { ...style.lead, size: LEAD_SIZES.at(-1) ?? 0 }, leadBox);
  const eyebrow =
    words.eyebrow === undefined
      ? undefined
      : setText(words.eyebrow, style.eyebrow, { ...box, maxLines: 1 });
  const aboveHeading = eyebrow ? eyebrow.height + GAP.eyebrow : 0;
  const wordmark = setText(SITE_NAME, style.wordmark, { ...box, language: 'en', maxLines: 1 });
  // Its frame ends at its ink, and the round e and a dip below the baseline (at 0), so the frame
  // has to rise that much less for the baseline to land on the mark's feet.
  const wordmarkLift = WORDMARK_SIZE * LOCKUP.drop - (wordmark.top + wordmark.height);
  const address = setText(new URL(siteUrl()).host, style.address, { ...box, maxLines: 1 });
  const room =
    size.height -
    FRAME.top -
    MARK -
    FRAME.belowMark -
    aboveHeading -
    GAP.heading -
    lead.height -
    FRAME.bottom;
  const heading = fitText(
    words.heading,
    { ...style.heading, leading: HEADING_LEADING[locale] ?? style.heading.leading },
    HEADING_SIZES,
    { ...box, maxLines: 3, maxHeight: room },
  );

  // A headline that has grown past the card stops the build, rather than leaving the card.
  if (!heading) {
    throw new Error(`The ${locale} share card has no room for "${words.heading}"`);
  }

  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        padding: `${FRAME.top}px ${FRAME.side}px ${FRAME.bottom}px`,
        backgroundColor: COLORS.ground,
        backgroundImage: GLOW,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {/* The word's baseline sits as high above the mark's edge as the mark's feet do. */}
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: WORDMARK_SIZE * LOCKUP.gap }}>
          <div style={{ display: 'flex', width: MARK, height: MARK, color: COLORS.foreground }}>
            <CanopyMark size={MARK} />
          </div>
          <Words color={COLORS.foreground} lift={wordmarkLift} set={wordmark} />
        </div>
        <Words color={COLORS.muted} set={address} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
        {eyebrow && <Words color={COLORS.muted} set={eyebrow} />}
        <div
          style={{
            display: 'flex',
            marginTop: eyebrow ? GAP.eyebrow : 0,
            marginBottom: GAP.heading,
          }}
        >
          <Words color={COLORS.foreground} set={heading} />
        </div>
        <Words color={COLORS.muted} set={lead} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: FRAME.band,
          backgroundColor: COLORS.accent,
        }}
      />
    </div>,
    size,
  );
}
