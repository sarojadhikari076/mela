import { toCurrencyCode, type InvoiceKind, type Language } from '@mela/contracts';
import { translatorFor } from '@mela/emails';
import { bikramSambatFor, formatDateIn, formatMoney, NEPAL_TIME_ZONE } from '@mela/i18n';
import PDFDocument from 'pdfkit';

import { BLACK, bytesOf, LINE, MUTED, registerFonts, write } from '#core/pdf/pdf-text.js';

/** A4, in points, with a margin a printer won't clip. */
const WIDTH = 595.28;
const MARGIN = 48;
const CONTENT = WIDTH - MARGIN * 2;
/** Item, quantity, price and amount, from the left margin. */
const COLUMNS = { item: 0, quantity: 300, price: 350, amount: 430 } as const;
const AMOUNT_WIDTH = CONTENT - COLUMNS.amount;

export type InvoicePdfInput = {
  kind: InvoiceKind;
  fiscalYear: string;
  number: number;
  sellerName: string;
  sellerTaxNumber: string;
  buyerName: string;
  currency: string;
  ticketsMinor: number;
  vatRateBp: number;
  vatMinor: number;
  feesMinor: number;
  totalMinor: number;
  issuedAt: Date;
  orderCode: string;
  eventName: string;
  lines: readonly {
    name: string;
    quantity: number;
    unitPriceMinor: number;
    discountMinor: number;
  }[];
  language: Language;
};

type Words = ReturnType<typeof translatorFor>;

function moneyIn(currency: string) {
  const code = toCurrencyCode(currency);

  return (amountMinor: number) => formatMoney({ amountMinor, currency: code });
}

/** A label and its value on one line, the value set to the right. */
function row(document: PDFKit.PDFDocument, label: string, value: string, isBold = false) {
  const y = document.y;
  const weight = isBold ? 'bold' : 'regular';

  write(document, label, { weight, size: 10, x: MARGIN, y, width: COLUMNS.amount });
  write(document, value, {
    weight,
    size: 10,
    x: MARGIN + COLUMNS.amount,
    y,
    width: AMOUNT_WIDTH,
    align: 'right',
  });
  document.moveDown(0.4);
}

function rule(document: PDFKit.PDFDocument) {
  const y = document.y + 4;

  document
    .moveTo(MARGIN, y)
    .lineTo(WIDTH - MARGIN, y)
    .strokeColor(LINE)
    .lineWidth(1)
    .stroke();
  document.y = y + 8;
}

function header(document: PDFKit.PDFDocument, input: InvoicePdfInput, t: Words) {
  const { language, issuedAt } = input;
  const bs = bikramSambatFor(issuedAt, { timeZone: NEPAL_TIME_ZONE, language });
  const ad = formatDateIn(issuedAt.toISOString(), { language });

  document.fillColor(BLACK);
  write(document, t(`invoice.${input.kind}`), { weight: 'bold', size: 20, x: MARGIN, y: MARGIN });
  document.moveDown(0.2).fillColor(MUTED);
  write(
    document,
    t('invoice.number', { number: String(input.number), fiscalYear: input.fiscalYear }),
    {
      weight: 'regular',
      size: 10,
      x: MARGIN,
    },
  );
  write(document, `${t('invoice.date')}: ${bs === null ? ad : `${bs} (${ad})`}`, {
    weight: 'regular',
    size: 10,
    x: MARGIN,
  });
  document.moveDown(1).fillColor(BLACK);
  write(document, t('invoice.seller'), { weight: 'bold', size: 10, x: MARGIN });
  write(document, input.sellerName, { weight: 'regular', size: 10, x: MARGIN });
  write(document, t('invoice.pan', { pan: input.sellerTaxNumber }), {
    weight: 'regular',
    size: 10,
    x: MARGIN,
  });
  document.moveDown(0.6);
  write(document, t('invoice.buyer'), { weight: 'bold', size: 10, x: MARGIN });
  write(document, input.buyerName, { weight: 'regular', size: 10, x: MARGIN });
  document.fillColor(MUTED);
  write(document, t('invoice.order', { code: input.orderCode, event: input.eventName }), {
    weight: 'regular',
    size: 10,
    x: MARGIN,
  });
  document.moveDown(1).fillColor(BLACK);
}

function lines(document: PDFKit.PDFDocument, input: InvoicePdfInput, t: Words) {
  const money = moneyIn(input.currency);
  const head = document.y;
  const cell = (text: string, x: number, width: number, align: 'left' | 'right', y: number) => {
    write(document, text, { weight: 'regular', size: 10, x: MARGIN + x, y, width, align });
  };

  document.fillColor(MUTED);
  cell(t('invoice.item'), COLUMNS.item, COLUMNS.quantity - 8, 'left', head);
  cell(t('invoice.quantity'), COLUMNS.quantity, 44, 'right', head);
  cell(t('invoice.price'), COLUMNS.price, 72, 'right', head);
  cell(t('invoice.amount'), COLUMNS.amount, AMOUNT_WIDTH, 'right', head);
  rule(document);
  document.fillColor(BLACK);

  for (const line of input.lines) {
    const y = document.y;

    cell(line.name, COLUMNS.item, COLUMNS.quantity - 8, 'left', y);

    const below = document.y;

    cell(String(line.quantity), COLUMNS.quantity, 44, 'right', y);
    cell(money(line.unitPriceMinor), COLUMNS.price, 72, 'right', y);
    cell(money(line.unitPriceMinor * line.quantity), COLUMNS.amount, AMOUNT_WIDTH, 'right', y);
    document.y = Math.max(below, document.y);

    if (line.discountMinor > 0) {
      document.fillColor(MUTED);
      row(document, t('invoice.discount'), `-${money(line.discountMinor)}`);
      document.fillColor(BLACK);
    }

    document.moveDown(0.4);
  }

  rule(document);
}

function totals(document: PDFKit.PDFDocument, input: InvoicePdfInput, t: Words) {
  const money = moneyIn(input.currency);

  row(document, t('invoice.tickets'), money(input.ticketsMinor), true);

  if (input.kind === 'TAX_INVOICE') {
    document.fillColor(MUTED);
    row(document, t('invoice.taxable'), money(input.ticketsMinor - input.vatMinor));
    row(document, t('invoice.vat', { rate: String(input.vatRateBp / 100) }), money(input.vatMinor));
  } else {
    document.fillColor(MUTED);
    write(document, t('invoice.noVat'), { weight: 'regular', size: 9, x: MARGIN, width: CONTENT });
    document.moveDown(0.4);
  }

  document.fillColor(BLACK);

  if (input.feesMinor > 0) {
    row(document, t('invoice.fees'), money(input.feesMinor));
    document.fillColor(MUTED);
    write(document, t('invoice.feesNote'), {
      weight: 'regular',
      size: 9,
      x: MARGIN,
      width: CONTENT,
    });
    document.moveDown(0.4).fillColor(BLACK);
  }

  rule(document);
  row(document, t('invoice.total'), money(input.totalMinor), true);
}

/**
 * The invoice as a buyer keeps it (decision 468): who sold, under which PAN, to whom, the order's
 * lines, the VAT inside them on a tax invoice, and Mela's fees named apart. Dated in Bikram Sambat
 * with AD beside it, in English or Nepali.
 */
export function renderInvoicePdf(input: InvoicePdfInput): Promise<Buffer> {
  const t = translatorFor(input.language);
  const document = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    info: { Title: input.orderCode },
  });
  const bytes = bytesOf(document);

  registerFonts(document);
  header(document, input, t);
  lines(document, input, t);
  totals(document, input, t);
  document.moveDown(2).fillColor(MUTED);
  write(document, t('invoice.footer', { seller: input.sellerName }), {
    weight: 'regular',
    size: 9,
    x: MARGIN,
    width: CONTENT,
  });
  document.end();

  return bytes;
}
