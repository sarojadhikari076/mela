import type { Language } from '@mela/contracts';
import { translatorFor, type EmailTranslator } from '@mela/emails';
import PDFDocument from 'pdfkit';

import {
  BLACK,
  bytesOf,
  LINE,
  MUTED,
  registerFonts,
  write,
  writeCentred,
} from '#core/pdf/pdf-text.js';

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
  const document = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    autoFirstPage: false,
    info: { Title: t('pdf.title', { event: details.eventName }), Author: 'Mela' },
  });
  const bytes = bytesOf(document);

  registerFonts(document);
  details.tickets.forEach((ticket, position) => {
    document.addPage();
    drawTicket(document, details, ticket, position);
  });
  document.end();

  return bytes;
}
