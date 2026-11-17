import type { BookingOccasion, Language } from '@mela/contracts';
import { bikramSambatMonth, bikramSambatOfDate, inNepaliDigits } from '@mela/i18n';
import PDFDocument from 'pdfkit';

import { BLACK, bytesOf, LINE, MUTED, registerFonts, write } from '#core/pdf/pdf-text.js';

import type { KitchenSheet } from '../domain/function-sheet.js';

/**
 * The function sheet on paper (doc 22, P1h; decision 680): the kitchen's copy, A4, pinned up by
 * the pass. Everything the floor works from and nothing about money, which its type can't carry.
 * In Nepali or English, Devanagari drawn as the invoice and the tickets draw it (decision 440).
 */

/** A4, in points, with a margin a printer won't clip. */
const WIDTH = 595.28;
const MARGIN = 48;
const CONTENT = WIDTH - MARGIN * 2;
const MINUTES_IN_A_DAY = 1_440;
const MINUTES_IN_AN_HOUR = 60;
/** A list's mark: the built-in face has no bullet, and an en dash it draws (`pdf-text.ts`). */
const MARK = '–';

type Words = {
  title: string;
  occasion: Record<BookingOccasion, string>;
  plates: string;
  platesUnknown: string;
  package: string;
  hallOnly: string;
  hallIncluded: string;
  hallExtra: string;
  addOns: string;
  none: string;
  notes: string;
  contact: string;
  held: string;
};

const WORDS: Record<Language, Words> = {
  en: {
    title: 'Function sheet',
    occasion: {
      WEDDING: 'Wedding',
      RECEPTION: 'Reception',
      BRATABANDHA: 'Bratabandha',
      PASNI: 'Pasni',
      BIRTHDAY: 'Birthday',
      CORPORATE: 'Corporate',
      OTHER: 'Function',
    },
    plates: 'Plates guaranteed',
    platesUnknown: 'Not agreed yet',
    package: 'Menu',
    hallOnly: 'The hall alone, no package',
    hallIncluded: 'The hall is included',
    hallExtra: 'The hall is charged on its own',
    addOns: 'Add-ons',
    none: 'None',
    notes: 'Notes',
    contact: 'Family’s number',
    held: 'On hold, not yet confirmed',
  },
  ne: {
    title: 'समारोह पाना',
    occasion: {
      WEDDING: 'विवाह',
      RECEPTION: 'रिसेप्सन',
      BRATABANDHA: 'व्रतबन्ध',
      PASNI: 'पास्नी',
      BIRTHDAY: 'जन्मदिन',
      CORPORATE: 'कर्पोरेट',
      OTHER: 'समारोह',
    },
    plates: 'पक्का प्लेट',
    platesUnknown: 'अझै तय भएको छैन',
    package: 'मेनु',
    hallOnly: 'हल मात्र, प्याकेज छैन',
    hallIncluded: 'हल समावेश छ',
    hallExtra: 'हलको भाडा छुट्टै',
    addOns: 'थप सेवा',
    none: 'छैन',
    notes: 'टिप्पणी',
    contact: 'परिवारको नम्बर',
    held: 'होल्डमा, अझै पक्का भएको छैन',
  },
};

const AD_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const digits = (value: number | string, language: Language) =>
  language === 'ne' ? inNepaliDigits(value) : String(value);

/** "17:00", past midnight as the next day's clock, as a shift's minutes are kept. */
function clock(minute: number, language: Language): string {
  const inDay = minute % MINUTES_IN_A_DAY;
  const hours = String(Math.floor(inDay / MINUTES_IN_AN_HOUR)).padStart(2, '0');
  const minutes = String(inDay % MINUTES_IN_AN_HOUR).padStart(2, '0');

  return digits(`${hours}:${minutes}`, language);
}

/** "12 Mangsir 2083 (28 Nov 2026)", BS first as a palace says it, the AD day beside it. */
function dayOf(date: string, language: Language): string {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  const ad = `${String(day)} ${AD_MONTHS[month - 1] ?? ''} ${String(year)}`;
  const bs = bikramSambatOfDate(date);

  if (!bs) {
    return ad;
  }

  return `${digits(bs.day, language)} ${bikramSambatMonth(bs.month, language)} ${digits(bs.year, language)} (${ad})`;
}

function heading(document: PDFKit.PDFDocument, text: string) {
  document.moveDown(0.8).fillColor(MUTED);
  write(document, text, { weight: 'bold', size: 10, x: MARGIN, width: CONTENT });
  document.fillColor(BLACK).moveDown(0.2);
}

function body(document: PDFKit.PDFDocument, text: string, size = 12) {
  write(document, text, { weight: 'regular', size, x: MARGIN, width: CONTENT });
}

function rule(document: PDFKit.PDFDocument) {
  const y = document.y + 6;

  document
    .moveTo(MARGIN, y)
    .lineTo(WIDTH - MARGIN, y)
    .strokeColor(LINE)
    .lineWidth(1)
    .stroke();
  document.y = y + 6;
}

/** Who, where and when: the top of the sheet, read from across the kitchen. */
function header(document: PDFKit.PDFDocument, sheet: KitchenSheet, language: Language) {
  const t = WORDS[language];

  document.fillColor(MUTED);
  write(document, `${sheet.venueName} · ${t.title}`, {
    weight: 'regular',
    size: 10,
    x: MARGIN,
    y: MARGIN,
    width: CONTENT,
  });
  document.fillColor(BLACK).moveDown(0.3);
  write(document, `${sheet.familyName} · ${t.occasion[sheet.occasion]}`, {
    weight: 'bold',
    size: 22,
    x: MARGIN,
    width: CONTENT,
  });
  document.moveDown(0.2);
  write(document, dayOf(sheet.date, language), {
    weight: 'bold',
    size: 14,
    x: MARGIN,
    width: CONTENT,
  });
  body(
    document,
    `${sheet.hallName} · ${sheet.shiftName} · ${clock(sheet.startMinute, language)}–${clock(sheet.endMinute, language)}`,
    14,
  );

  if (sheet.status === 'HELD') {
    document.fillColor(MUTED);
    body(document, t.held, 11);
    document.fillColor(BLACK);
  }

  rule(document);
}

/** What the kitchen cooks and the decorators set up. */
function food(document: PDFKit.PDFDocument, sheet: KitchenSheet, language: Language) {
  const t = WORDS[language];

  heading(document, t.plates);
  write(document, sheet.plates === null ? t.platesUnknown : digits(sheet.plates, language), {
    weight: 'bold',
    size: 20,
    x: MARGIN,
    width: CONTENT,
  });

  heading(document, t.package);

  if (sheet.package) {
    write(document, sheet.package.name, { weight: 'bold', size: 12, x: MARGIN, width: CONTENT });
    sheet.package.menu.forEach((dish) => {
      body(document, `${MARK}  ${dish}`);
    });
  } else {
    body(document, t.hallOnly);
  }

  document.fillColor(MUTED);
  body(document, sheet.hallIncluded ? t.hallIncluded : t.hallExtra, 10);
  document.fillColor(BLACK);

  heading(document, t.addOns);

  if (sheet.addOns.length === 0) {
    body(document, t.none);
  }

  sheet.addOns.forEach(({ name, quantity }) => {
    body(document, `${MARK}  ${name} × ${digits(quantity, language)}`);
  });
}

/** The notes, and the family's number when the reader may see it. */
function rest(document: PDFKit.PDFDocument, sheet: KitchenSheet, language: Language) {
  const t = WORDS[language];

  heading(document, t.notes);
  body(document, sheet.notes.trim() === '' ? t.none : sheet.notes);

  if (sheet.familyPhone) {
    heading(document, t.contact);
    body(document, sheet.familyPhone);
  }
}

/** The kitchen's copy as an A4 PDF. Long menus run on to a second page on their own. */
export function functionSheetPdf(sheet: KitchenSheet, language: Language): Promise<Buffer> {
  const document = new PDFDocument({
    size: 'A4',
    margin: MARGIN,
    info: { Title: `${WORDS[language].title}: ${sheet.familyName}` },
  });
  const bytes = bytesOf(document);

  registerFonts(document);
  header(document, sheet, language);
  food(document, sheet, language);
  rest(document, sheet, language);
  document.end();

  return bytes;
}
