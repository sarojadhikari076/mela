import PDFDocument from 'pdfkit';

export type TicketPdfTicket = {
  name: string;
  code: string;
  choices: string[];
  /** PNG. */
  qr: Buffer;
};

export type TicketPdfDetails = {
  eventName: string;
  organiserName: string;
  when: string;
  venueName: string;
  venueAddress: string;
  orderCode: string;
  holderName: string;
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
const REGULAR = 'Helvetica';
const BOLD = 'Helvetica-Bold';

/** The built-in fonts stop at Latin, and a stray box beats a page of nonsense. */
const printable = (text: string) => text.replace(/[^ -ÿ£€’‘“”–—]/g, '?');

function fact(
  document: PDFKit.PDFDocument,
  label: string,
  value: string,
  x: number,
  width: number,
) {
  document
    .font(BOLD)
    .fontSize(8)
    .fillColor(MUTED)
    .text(label.toUpperCase(), x, undefined, { width });
  document
    .moveDown(0.15)
    .font(REGULAR)
    .fontSize(11)
    .fillColor(BLACK)
    .text(printable(value), x, undefined, { width })
    .moveDown(0.7);
}

/** One page for each ticket, so a group can split them up. */
function drawTicket(
  document: PDFKit.PDFDocument,
  details: TicketPdfDetails,
  ticket: TicketPdfTicket,
  position: number,
) {
  const { cover, tickets } = details;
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

  document
    .font(BOLD)
    .fontSize(24)
    .fillColor(BLACK)
    .text(printable(details.eventName), MARGIN, top, { width: CONTENT_WIDTH });
  document
    .moveDown(0.2)
    .font(REGULAR)
    .fontSize(11)
    .fillColor(MUTED)
    .text(printable(`By ${details.organiserName}`), { width: CONTENT_WIDTH });

  const ruleY = document.y + 14;

  document
    .moveTo(MARGIN, ruleY)
    .lineTo(PAGE_WIDTH - MARGIN, ruleY)
    .lineWidth(1)
    .stroke(LINE);

  const columnY = ruleY + 18;
  const left = CONTENT_WIDTH - QR_SIZE - 28;
  const qrX = PAGE_WIDTH - MARGIN - QR_SIZE;

  document.image(ticket.qr, qrX, columnY, { width: QR_SIZE, height: QR_SIZE });
  document
    .font('Courier-Bold')
    .fontSize(14)
    .fillColor(BLACK)
    .text(ticket.code, qrX, columnY + QR_SIZE + 6, { width: QR_SIZE, align: 'center' });
  document
    .font(REGULAR)
    .fontSize(8)
    .fillColor(MUTED)
    .text('Door code, if the QR won’t scan', qrX, undefined, { width: QR_SIZE, align: 'center' });

  document.y = columnY;
  fact(document, 'Ticket', ticket.name, MARGIN, left);

  if (ticket.choices.length > 0) {
    fact(document, 'Includes', ticket.choices.join(', '), MARGIN, left);
  }

  fact(document, 'When', details.when, MARGIN, left);
  fact(
    document,
    'Where',
    [details.venueName, details.venueAddress].filter((part) => part !== '').join(', '),
    MARGIN,
    left,
  );
  fact(document, 'Name', details.holderName, MARGIN, left);
  fact(document, 'Order', details.orderCode, MARGIN, left);

  if (details.minimumAge !== null) {
    fact(
      document,
      'Age',
      `${String(details.minimumAge)} and over. ID may be asked for.`,
      MARGIN,
      left,
    );
  }

  const footY = Math.max(document.y, columnY + QR_SIZE + 44) + 8;

  document
    .moveTo(MARGIN, footY)
    .lineTo(PAGE_WIDTH - MARGIN, footY)
    .lineWidth(1)
    .stroke(LINE);
  document
    .font(REGULAR)
    .fontSize(9)
    .fillColor(MUTED)
    .text(printable(details.refundPolicy), MARGIN, footY + 12, { width: CONTENT_WIDTH })
    .moveDown(0.4)
    .text(
      `Ticket ${String(position + 1)} of ${String(tickets.length)}. Each QR code lets one person in once, so keep it private.`,
      { width: CONTENT_WIDTH },
    );
}

/** Black on white, like the QR codes, so it prints on anything. */
export function renderTicketPdf(details: TicketPdfDetails): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const document = new PDFDocument({
      size: 'A4',
      margin: MARGIN,
      autoFirstPage: false,
      info: { Title: `Tickets for ${printable(details.eventName)}`, Author: 'TicketPulse' },
    });
    const chunks: Buffer[] = [];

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
