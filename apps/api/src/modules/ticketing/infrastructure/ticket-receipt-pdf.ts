import { translatorFor } from '@mela/emails';
import PDFDocument from 'pdfkit';

import { BLACK, bytesOf, MUTED, registerFonts, write, writeCentred } from '#core/pdf/pdf-text.js';

import type { TicketPdfDetails, TicketPdfTicket } from './ticket-pdf.js';

/** 80 mm, the paper a counter's thermal printer takes, in points. */
const WIDTH = 226.77;
const MARGIN = 12;
const CONTENT = WIDTH - MARGIN * 2;
const QR_SIZE = 170;
/** Tall enough for the longest name to wrap twice; a thermal printer cuts where the page ends. */
const HEIGHT = 470;

/** One ticket on one slip: what and when, the QR, and its door code under it. */
function drawSlip(
  document: PDFKit.PDFDocument,
  details: TicketPdfDetails,
  ticket: TicketPdfTicket,
  position: number,
) {
  const t = translatorFor(details.language);

  document.fillColor(BLACK);
  write(document, details.eventName, {
    weight: 'bold',
    size: 13,
    x: MARGIN,
    y: MARGIN,
    width: CONTENT,
    align: 'center',
  });
  document.moveDown(0.3).fillColor(MUTED);
  write(document, details.when, {
    weight: 'regular',
    size: 9,
    x: MARGIN,
    width: CONTENT,
    align: 'center',
  });
  write(document, details.venueName, {
    weight: 'regular',
    size: 9,
    x: MARGIN,
    width: CONTENT,
    align: 'center',
  });
  document.moveDown(0.6).fillColor(BLACK);
  write(document, ticket.name, {
    weight: 'bold',
    size: 11,
    x: MARGIN,
    width: CONTENT,
    align: 'center',
  });

  const top = document.y + 6;
  const left = (WIDTH - QR_SIZE) / 2;

  document.image(ticket.qr, left, top, { width: QR_SIZE, height: QR_SIZE });
  document
    .font('Courier-Bold')
    .fontSize(13)
    .fillColor(BLACK)
    .text(ticket.code, MARGIN, top + QR_SIZE + 4, { width: CONTENT, align: 'center' });
  document.fillColor(MUTED);
  writeCentred(document, t('pdf.doorCode'), {
    weight: 'regular',
    size: 7,
    x: MARGIN,
    y: document.y,
    width: CONTENT,
  });
  document.moveDown(0.8);
  write(document, `${t('pdf.order')} ${details.orderCode}`, {
    weight: 'regular',
    size: 8,
    x: MARGIN,
    width: CONTENT,
    align: 'center',
  });
  write(document, t('pdf.footer', { position: position + 1, count: details.tickets.length }), {
    weight: 'regular',
    size: 7,
    x: MARGIN,
    width: CONTENT,
    align: 'center',
  });
}

/**
 * The same tickets at 80 mm wide, one slip each, for the thermal printer at a counter (decision
 * 458). Black on white, with no cover, which a thermal printer can't draw.
 */
export function renderTicketReceiptPdf(details: TicketPdfDetails): Promise<Buffer> {
  const t = translatorFor(details.language);
  const document = new PDFDocument({
    size: [WIDTH, HEIGHT],
    margin: MARGIN,
    autoFirstPage: false,
    info: { Title: t('pdf.title', { event: details.eventName }), Author: 'Mela' },
  });
  const bytes = bytesOf(document);

  registerFonts(document);
  details.tickets.forEach((ticket, position) => {
    document.addPage();
    drawSlip(document, details, ticket, position);
  });
  document.end();

  return bytes;
}
