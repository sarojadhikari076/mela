import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { Language } from '@mela/contracts';
import { translatorFor, type EmailTranslator } from '@mela/emails';
import PDFDocument from 'pdfkit';

export type TicketPdfTicket = {
  name: string;
  holderName: string;
  code: string;
  choices: string[];
  /** PNG. */
  qr: Buffer;
};

export type TicketPdfDetails = {
  /** The order's, which the labels are in (decision 440). */
  language: Language;
  eventName: string;
  organiserName: string;
  when: string;
  venueName: string;
  venueAddress: string;
  orderCode: string;
  refundPolicy: string;
  minimumAge: number | null;
  /** JPEG or PNG. Null when the event has no artwork, or it couldn't be read. */
  cover: Buffer | null;
  tickets: TicketPdfTicket[];
};

const MARGIN = 48;
const PAGE_WIDTH = 595.28;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const COVER_HEIGHT = 170;
const QR_SIZE = 200;
const BLACK = '#18181b';
const MUTED = '#57575f';
const LINE = '#e4e4e7';

type Weight = 'regular' | 'bold';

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
function write(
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
function writeCentred(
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

function fact(
  document: PDFKit.PDFDocument,
  label: string,
  value: string,
  x: number,
  width: number,
) {
  document.fillColor(MUTED);
  write(document, label.toUpperCase(), { weight: 'bold', size: 8, x, width });
  document.moveDown(0.15).fillColor(BLACK);
  write(document, value, { weight: 'regular', size: 11, x, width });
  document.moveDown(0.7);
}

/** The QR code with its door code under it, at the page's right. */
function drawCode(
  document: PDFKit.PDFDocument,
  t: EmailTranslator,
  ticket: TicketPdfTicket,
  top: number,
) {
  const qrX = PAGE_WIDTH - MARGIN - QR_SIZE;

  document.image(ticket.qr, qrX, top, { width: QR_SIZE, height: QR_SIZE });
  document
    .font('Courier-Bold')
    .fontSize(14)
    .fillColor(BLACK)
    .text(ticket.code, qrX, top + QR_SIZE + 6, { width: QR_SIZE, align: 'center' });
  document.fillColor(MUTED);
  writeCentred(document, t('pdf.doorCode'), {
    weight: 'regular',
    size: 8,
    x: qrX,
    y: document.y,
    width: QR_SIZE,
  });
}

/** One page for each ticket, so a group can split them up. */
function drawTicket(
  document: PDFKit.PDFDocument,
  details: TicketPdfDetails,
  ticket: TicketPdfTicket,
  position: number,
) {
  const { cover, tickets } = details;
  const t = translatorFor(details.language);
  let top = MARGIN;

  if (cover) {
    document.save();
    document.rect(MARGIN, top, CONTENT_WIDTH, COVER_HEIGHT).clip();
    document.image(cover, MARGIN, top, {
      cover: [CONTENT_WIDTH, COVER_HEIGHT],
      align: 'center',
      valign: 'center',
    });
    document.restore();
    top += COVER_HEIGHT + 20;
  }

  document.fillColor(BLACK);
  write(document, details.eventName, {
    weight: 'bold',
    size: 24,
    x: MARGIN,
    y: top,
    width: CONTENT_WIDTH,
  });
  document.moveDown(0.2).fillColor(MUTED);
  write(document, t('pdf.byline', { organiser: details.organiserName }), {
    weight: 'regular',
    size: 11,
    x: MARGIN,
    width: CONTENT_WIDTH,
  });

  const ruleY = document.y + 14;

  document
    .moveTo(MARGIN, ruleY)
    .lineTo(PAGE_WIDTH - MARGIN, ruleY)
    .lineWidth(1)
    .stroke(LINE);

  const columnY = ruleY + 18;
  const left = CONTENT_WIDTH - QR_SIZE - 28;

  drawCode(document, t, ticket, columnY);

  document.y = columnY;
  fact(document, t('pdf.ticket'), ticket.name, MARGIN, left);

  if (ticket.choices.length > 0) {
    fact(document, t('pdf.includes'), ticket.choices.join(', '), MARGIN, left);
  }

  fact(document, t('pdf.when'), details.when, MARGIN, left);
  fact(
    document,
    t('pdf.where'),
    [details.venueName, details.venueAddress].filter((part) => part !== '').join(', '),
    MARGIN,
    left,
  );
  fact(document, t('pdf.name'), ticket.holderName, MARGIN, left);
  fact(document, t('pdf.order'), details.orderCode, MARGIN, left);

  if (details.minimumAge !== null) {
    fact(document, t('pdf.age'), t('pdf.ageValue', { age: details.minimumAge }), MARGIN, left);
  }

  const footY = Math.max(document.y, columnY + QR_SIZE + 44) + 8;

  document
    .moveTo(MARGIN, footY)
    .lineTo(PAGE_WIDTH - MARGIN, footY)
    .lineWidth(1)
    .stroke(LINE);
  document.fillColor(MUTED);
  write(document, details.refundPolicy, {
    weight: 'regular',
    size: 9,
    x: MARGIN,
    y: footY + 12,
    width: CONTENT_WIDTH,
  });
  document.moveDown(0.4);
  write(document, t('pdf.footer', { position: position + 1, count: tickets.length }), {
    weight: 'regular',
    size: 9,
    x: MARGIN,
    width: CONTENT_WIDTH,
  });
}

/** Black on white, like the QR codes, so it prints on anything. */
export function renderTicketPdf(details: TicketPdfDetails): Promise<Buffer> {
  const t = translatorFor(details.language);

  return new Promise((resolve, reject) => {
    const document = new PDFDocument({
      size: 'A4',
      margin: MARGIN,
      autoFirstPage: false,
      info: { Title: t('pdf.title', { event: details.eventName }), Author: 'Mela' },
    });
    const chunks: Buffer[] = [];

    document.registerFont(DEVANAGARI.regular, DEVANAGARI_FILES.regular);
    document.registerFont(DEVANAGARI.bold, DEVANAGARI_FILES.bold);
    document.on('data', (chunk: Buffer) => chunks.push(chunk));
    document.on('end', () => {
      resolve(Buffer.concat(chunks));
    });
    document.on('error', reject);

    details.tickets.forEach((ticket, position) => {
      document.addPage();
      drawTicket(document, details, ticket, position);
    });
    document.end();
  });
}
