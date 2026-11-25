import { inLatinDigits, inNepaliDigits } from './nepali-dates.js';

const PAISA_IN_RUPEE = 100;
const LAKH = 100_000;
const CRORE = 10_000_000;

type Scale = { size: number; en: string; ne: string };

const SCALES: readonly Scale[] = [
  { size: CRORE, en: 'crore', ne: 'करोड' },
  { size: LAKH, en: 'lakh', ne: 'लाख' },
];

/** Up to two decimals, with none written that aren't needed: 1.2, 8, 12.75. */
const short = (value: number) => String(Math.round(value * 100) / 100);

/** Grouped the South Asian way, 50,000 and 5,00,000, in the reader's digits. */
function grouped(rupees: number, language: 'en' | 'ne'): string {
  const text = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(rupees);

  return language === 'ne' ? inNepaliDigits(text) : text;
}

/**
 * A family's sum the way they say it (doc 24): "Rs 8 lakh", "Rs 1.2 crore", "रु ८ लाख", and under
 * a lakh "Rs 50,000". Paisa in; rupees out, rounded to the rupee, since a budget is never exact.
 */
export function formatLakh(amountMinor: number, language: 'en' | 'ne'): string {
  const rupees = Math.round(amountMinor / PAISA_IN_RUPEE);
  const mark = language === 'ne' ? 'रु' : 'Rs';
  const scale = SCALES.find(({ size }) => rupees >= size);

  if (!scale) {
    return `${mark} ${grouped(rupees, language)}`;
  }

  const number = short(rupees / scale.size);

  return language === 'ne'
    ? `${mark} ${inNepaliDigits(number)} ${scale.ne}`
    : `${mark} ${number} ${scale.en}`;
}

const PAISA_IN_LAKH = LAKH * PAISA_IN_RUPEE;

/**
 * A sum typed in lakh, "8.5" or "८.५", as paisa (doc 24): null for an empty box, and NaN for
 * anything that isn't a sum from nothing up to `mostLakh`.
 */
export function minorFromLakh(typed: string, mostLakh: number): number | null {
  const trimmed = inLatinDigits(typed.trim());

  if (trimmed === '') {
    return null;
  }

  const lakh = Number(trimmed);

  return Number.isFinite(lakh) && lakh >= 0 && lakh <= mostLakh
    ? Math.round(lakh * PAISA_IN_LAKH)
    : Number.NaN;
}

/** A sum in paisa as a lakh box shows it: "8.5", or empty for none. */
export const lakhOfMinor = (amountMinor: number | null): string =>
  amountMinor === null ? '' : String(amountMinor / PAISA_IN_LAKH);

/** A count typed in either script, such as guests: null for an empty box, NaN outside 1 to `most`. */
export function countFromTyped(typed: string, most: number): number | null {
  const trimmed = inLatinDigits(typed.trim());

  if (trimmed === '') {
    return null;
  }

  const count = Number(trimmed);

  return Number.isInteger(count) && count >= 1 && count <= most ? count : Number.NaN;
}
