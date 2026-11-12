import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Text on a printed ticket in either script (decision 440), shared by the A4 page and the 80 mm
 * receipt (decision 458): Devanagari runs in Noto, which pdfkit shapes, and the rest in the
 * built-in faces, each on the same baseline.
 */

export const BLACK = '#18181b';
export const MUTED = '#57575f';
export const LINE = '#e4e4e7';

export type Weight = 'regular' | 'bold';

/** The built-in faces, which stop at Latin, so English PDFs look as they always have. */
const LATIN: Record<Weight, string> = { regular: 'Helvetica', bold: 'Helvetica-Bold' };

/**
 * Noto Sans Devanagari, for Nepali and for any name or event written in it (decision 440). Only
 * its Devanagari subset: everything else stays in the built-in face, so the files stay small.
 */
const DEVANAGARI: Record<Weight, string> = {
  regular: 'NotoSansDevanagari',
  bold: 'NotoSansDevanagari-Bold',
};

const devanagariFile = (weight: number) =>
  readFileSync(
    fileURLToPath(
      import.meta.resolve(
        `@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-${String(weight)}-normal.woff`,
      ),
    ),
  );

const DEVANAGARI_FILES: Record<Weight, Buffer> = {
  regular: devanagariFile(400),
  bold: devanagariFile(700),
};

/**
 * Devanagari as Unicode marks it, so the danda (।) comes with it although it is shared with other
 * scripts, and the zero-width joiners that shape a conjunct.
 */
const DEVANAGARI_CHAR = /^(?:\p{Script_Extensions=Devanagari}|\u200C|\u200D)$/u;
const DEVANAGARI_RUN = /((?:\p{Script_Extensions=Devanagari}|\u200C|\u200D)+)/u;

/** Anything neither face can draw becomes a box-free `?`, which beats a page of nonsense. */
const printable = (text: string) =>
  text.replace(/[^ -ÿ£€’‘“”–—]/gu, (char) => (DEVANAGARI_CHAR.test(char) ? char : '?'));

/**
 * Helvetica's ascender, in thousandths of the size. pdfkit puts a run's baseline its own font's
 * ascender below the line's top, and Noto's is far taller than Helvetica's, so on a line with both
 * scripts the Devanagari would sit low. Every run takes Helvetica's instead: English stays exactly
 * where it always was, and Nepali sits on the same line.
 */
const HELVETICA_ASCENDER = 718;

const baselineAt = (size: number) => -(HELVETICA_ASCENDER / 1000) * size;

/** A piece of text split by script, each run with the face that draws it. */
function runsOf(text: string, weight: Weight) {
  const parts = printable(text)
    .split(DEVANAGARI_RUN)
    .filter((part) => part !== '');

  return (parts.length > 0 ? parts : ['']).map((run) => ({
    run,
    font: DEVANAGARI_RUN.test(run) ? DEVANAGARI[weight] : LATIN[weight],
  }));
}

type WriteOptions = PDFKit.Mixins.TextOptions & {
  weight: Weight;
  size: number;
  x?: number;
  y?: number;
};

/**
 * One piece of text, in as many runs as it has scripts: a Devanagari run in Noto, which pdfkit
 * shapes, and the rest in Helvetica, joined into one paragraph with `continued`. A space between
 * two Nepali words is its own run, which the built-in face draws.
 */
export function write(
  document: PDFKit.PDFDocument,
  text: string,
  { weight, size, x, y, ...options }: WriteOptions,
) {
  const runs = runsOf(text, weight);

  runs.forEach(({ run, font }, index) => {
    const at = { ...options, baseline: baselineAt(size), continued: index < runs.length - 1 };

    document.font(font).fontSize(size);

    if (index === 0) {
      document.text(run, x, y, at);
    } else {
      document.text(run, at);
    }
  });
}

type WriteCentredOptions = { weight: Weight; size: number; x: number; y: number; width: number };

/**
 * One short line, centred. pdfkit centres each `continued` run on its own, which stacks a
 * two-script line on itself, so the runs are measured and laid side by side here instead.
 */
export function writeCentred(
  document: PDFKit.PDFDocument,
  text: string,
  { weight, size, x, y, width }: WriteCentredOptions,
) {
  const runs = runsOf(text, weight).map((piece) => ({
    ...piece,
    width: document.font(piece.font).fontSize(size).widthOfString(piece.run),
  }));
  let left = x + (width - runs.reduce((total, run) => total + run.width, 0)) / 2;

  for (const { run, font, width: runWidth } of runs) {
    document
      .font(font)
      .fontSize(size)
      .text(run, left, y, {
        lineBreak: false,
        baseline: baselineAt(size),
      });
    left += runWidth;
  }
}

/** The Devanagari faces a document draws Nepali with, registered before any text. */
export function registerFonts(document: PDFKit.PDFDocument): void {
  document.registerFont(DEVANAGARI.regular, DEVANAGARI_FILES.regular);
  document.registerFont(DEVANAGARI.bold, DEVANAGARI_FILES.bold);
}

/** A document's bytes, once it ends. */
export function bytesOf(document: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];

    document.on('data', (chunk: Buffer) => chunks.push(chunk));
    document.on('end', () => {
      resolve(Buffer.concat(chunks));
    });
    document.on('error', reject);
  });
}
