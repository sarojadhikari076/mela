import * as hb from 'harfbuzzjs';

import { clampLines, fallbackRuns, placeOutline, wrapWords } from './text-layout';

/**
 * Words set as outlines, for pictures the server draws, such as the share cards (decision 587).
 *
 * `next/og` lays text out with Satori, which has no Indic shaping: it draws प्र as प्‌र and puts
 * ि after its consonant. So the words are shaped here by HarfBuzz, the shaper the browser itself
 * uses, and handed to Satori as one SVG path, which it only has to paint. The same fonts, axes
 * and language as the page give the same glyphs as the page.
 */

/** A font file and where its axes are set, as `font-stretch` and `font-weight` set them. */
export type Typeface = {
  data: Uint8Array;
  axes: Readonly<Record<string, number>>;
  /**
   * Letters joined along a headline, as Devanagari's are: letter-spacing would cut the line
   * between them, so it isn't applied. A browser applies it, which is the one place the cards
   * set Nepali differently from the page.
   */
  joined?: boolean;
};

/** How a piece of text is set. Sizes are pixels; `leading` and `tracking` are in ems. */
export type TypeStyle = {
  /** Tried in order for each character, as `font-family` is: the first that has it draws it. */
  faces: readonly Typeface[];
  size: number;
  leading: number;
  tracking?: number;
  uppercase?: boolean;
};

export type TextBox = {
  /** The widest line. */
  width: number;
  maxLines: number;
  /** The most the ink may take, top to bottom, when fitting. */
  maxHeight?: number;
  /** A BCP 47 tag. It picks localised forms, such as Nepali's own झ. */
  language: string;
};

/**
 * Set text: one path, its lines' baselines starting at 0, and the box its ink fills, so an
 * `<svg viewBox>` of `0 top width height` frames it exactly.
 */
export type SetText = {
  path: string;
  width: number;
  top: number;
  height: number;
};

type Glyph = { font: hb.Font; id: number; x: number; y: number };

const faces = new WeakMap<Uint8Array, hb.Face>();
const fonts = new Map<hb.Face, Map<string, hb.Font>>();

/** One HarfBuzz font per file and setting of its axes, made once. */
function fontFor({ data, axes }: Typeface) {
  const face = faces.get(data) ?? new hb.Face(new hb.Blob(data));
  const settings = Object.entries(axes);
  const key = settings.map(([tag, value]) => `${tag}=${value}`).join(',');
  const byAxes = fonts.get(face) ?? new Map<string, hb.Font>();
  let font = byAxes.get(key);

  if (!font) {
    font = new hb.Font(face);
    font.setVariations(settings.map(([tag, value]) => new hb.Variation(tag, value)));
    byAxes.set(key, font);
  }

  faces.set(data, face);
  fonts.set(face, byAxes);

  return font;
}

/** Shapes one line, run by run, into glyphs placed from 0 with their advances in pixels. */
function shapeLine(line: string, style: TypeStyle, language: string) {
  const fontsInOrder = style.faces.map(fontFor);
  const tracking = (style.tracking ?? 0) * style.size;
  const runs = fallbackRuns(
    line,
    fontsInOrder.length,
    (face, codePoint) => fontsInOrder[face]?.nominalGlyph(codePoint) !== undefined,
  );
  const glyphs: Glyph[] = [];
  let x = 0;

  for (const run of runs) {
    const font = fontsInOrder[run.face];

    if (!font) {
      continue;
    }

    const scale = style.size / font.face.upem;
    const spacing = style.faces[run.face]?.joined ? 0 : tracking;
    const buffer = new hb.Buffer();

    buffer.addText(run.text);
    buffer.setLanguage(language);
    buffer.guessSegmentProperties();
    hb.shape(font, buffer);

    const shaped = buffer.getGlyphInfosAndPositions();

    for (const [index, glyph] of shaped.entries()) {
      glyphs.push({
        font,
        id: glyph.codepoint,
        x: x + (glyph.xOffset ?? 0) * scale,
        y: (glyph.yOffset ?? 0) * scale,
      });
      x += (glyph.xAdvance ?? 0) * scale;

      // Letter-spacing follows each character, which is each cluster once shaped.
      if (shaped[index + 1]?.cluster !== glyph.cluster) {
        x += spacing;
      }
    }
  }

  return { glyphs, width: x };
}

function casedFor(text: string, style: TypeStyle, language: string) {
  return style.uppercase ? text.toLocaleUpperCase(language) : text;
}

/** Sets lines already broken, as one path. */
function setLines(lines: readonly string[], style: TypeStyle, language: string): SetText {
  const outlines: string[] = [];
  let width = 0;
  let top = Infinity;
  let bottom = -Infinity;

  for (const [index, line] of lines.entries()) {
    const baseline = index * style.leading * style.size;
    const shaped = shapeLine(line, style, language);

    width = Math.max(width, shaped.width);

    for (const glyph of shaped.glyphs) {
      const scale = style.size / glyph.font.face.upem;
      const extents = glyph.font.glyphExtents(glyph.id);
      const glyphBaseline = baseline - glyph.y;

      outlines.push(placeOutline(glyph.font.glyphToPath(glyph.id), glyph.x, glyphBaseline, scale));

      if (extents && extents.height !== 0) {
        top = Math.min(top, glyphBaseline - extents.yBearing * scale);
        bottom = Math.max(bottom, glyphBaseline - (extents.yBearing + extents.height) * scale);
      }
    }
  }

  return {
    path: outlines.join(''),
    width: Math.ceil(width),
    top: Math.floor(top),
    height: Math.ceil(bottom) - Math.floor(top),
  };
}

/** Sets text in `box`, ending in an ellipsis if it needs more than `box.maxLines` lines. */
export function setText(text: string, style: TypeStyle, box: TextBox): SetText {
  const cased = casedFor(text, style, box.language);
  const measure = (line: string) => shapeLine(line, style, box.language).width;
  const lines = clampLines(wrapWords(cased, box.width, measure), box.maxLines, box.width, measure);

  return setLines(lines, style, box.language);
}

/** Sets text whole at the largest of `sizes` that fits `box`, or says none does. */
export function fitText(
  text: string,
  style: Omit<TypeStyle, 'size'>,
  sizes: readonly number[],
  box: TextBox,
): SetText | undefined {
  for (const size of sizes) {
    const sized = { ...style, size };
    const cased = casedFor(text, sized, box.language);
    const measure = (line: string) => shapeLine(line, sized, box.language).width;
    const lines = wrapWords(cased, box.width, measure);

    if (lines.length > box.maxLines || lines.some((line) => measure(line) > box.width)) {
      continue;
    }

    const set = setLines(lines, sized, box.language);

    if (set.height <= (box.maxHeight ?? Infinity)) {
      return set;
    }
  }

  return undefined;
}
