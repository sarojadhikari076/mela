import { money, type Money } from '@mela/pricing';

import {
  bikramSambatFor,
  bikramSambatMonth,
  formatDayMonthIn,
  formatEventDay,
  formatEventStart,
  formatEventWhen,
  LANGUAGE_LOCALES,
  nepaliFiscalYear,
  type Language,
} from './bikram-sambat.js';
import { formatDateIn, formatDateTimeIn, formatLongDateIn, formatTimeIn } from './dates-in.js';
import { formatCount, formatMoney, formatMoneyCompact, formatPercent } from './format.js';
import { initials } from './names.js';
import { inNepaliDigits } from './nepali-dates.js';

/*
 * The golden file (doc 23's Testing, decision 994). Hermes ships its own Intl, which can format a
 * number or a date differently from Node's ICU, and the apps show what this package formats. Node
 * writes every case's output to `golden.json`; a phone works them out again on Hermes and
 * compares, on every SDK upgrade. `golden.spec.ts` keeps the file current with the code.
 */

const LANGUAGES: readonly Language[] = ['en', 'ne'];

/** The UK, Nepal, and a diaspora organiser's zone, each with its own daylight saving or none. */
const ZONES = ['Europe/London', 'Asia/Kathmandu', 'America/New_York'] as const;

/**
 * A summer evening, a winter morning, Nepal's new year, a minute that's tomorrow in Nepal, and a
 * moment with seconds, as an order is paid at: Hermes once read its zone a minute out (M5).
 */
const INSTANTS = [
  '2026-07-04T18:30:00.000Z',
  '2026-01-15T07:05:00.000Z',
  '2026-04-14T06:00:00.000Z',
  '2026-11-20T23:45:00.000Z',
  '2026-11-21T05:19:47.500Z',
] as const;

const AMOUNTS: readonly Money[] = [
  money(1234500, 'NPR'),
  money(100000000, 'NPR'),
  money(1999, 'GBP'),
  money(-2500, 'GBP'),
  money(0, 'USD'),
];

function moneyCases(add: (name: string, value: string) => void): void {
  for (const amount of AMOUNTS) {
    const name = `${amount.currency} ${String(amount.amountMinor)}`;

    add(`formatMoney ${name}`, formatMoney(amount));
    add(`formatMoneyCompact ${name}`, formatMoneyCompact(amount));

    for (const language of LANGUAGES) {
      add(`formatMoney ${name} ${language}`, formatMoney(amount, LANGUAGE_LOCALES[language]));
    }
  }

  for (const language of LANGUAGES) {
    add(`formatCount 1240 ${language}`, formatCount(1240, LANGUAGE_LOCALES[language]));
    add(`formatPercent 0.125 ${language}`, formatPercent(0.125, LANGUAGE_LOCALES[language]));
  }

  add('inNepaliDigits 2083', inNepaliDigits(2083));
  add('initials सीता शर्मा', initials('सीता शर्मा'));
}

function dateCases(add: (name: string, value: string) => void): void {
  for (const instant of INSTANTS) {
    add(`nepaliFiscalYear ${instant}`, nepaliFiscalYear(instant));

    for (const timeZone of ZONES) {
      for (const language of LANGUAGES) {
        const zone = { timeZone, language };
        const name = `${instant} ${timeZone} ${language}`;

        add(`formatDateIn ${name}`, formatDateIn(instant, zone));
        add(`formatLongDateIn ${name}`, formatLongDateIn(instant, zone));
        add(`formatTimeIn ${name}`, formatTimeIn(instant, zone));
        add(`formatDateTimeIn ${name}`, formatDateTimeIn(instant, zone));
        add(`formatDayMonthIn ${name}`, formatDayMonthIn(instant, zone));
        add(`formatEventDay ${name}`, formatEventDay(instant, zone));
        add(`formatEventStart ${name}`, formatEventStart(instant, zone));
        add(`formatEventWhen ${name}`, formatEventWhen(instant, zone));
        add(`bikramSambatFor ${name}`, bikramSambatFor(instant, zone) ?? 'none');
      }
    }
  }

  for (const language of LANGUAGES) {
    for (let month = 1; month <= 12; month += 1) {
      add(`bikramSambatMonth ${String(month)} ${language}`, bikramSambatMonth(month, language));
    }
  }
}

/** Every case's output, by name. */
export function goldenCases(): Record<string, string> {
  const cases: Record<string, string> = {};
  const add = (name: string, value: string) => {
    cases[name] = value;
  };

  moneyCases(add);
  dateCases(add);

  return cases;
}

/** Where Hermes and the golden file disagree: each case's name, what Node wrote, what it made. */
export type GoldenDifference = { name: string; expected: string; actual: string | undefined };

export function goldenDifferences(golden: Record<string, string>): GoldenDifference[] {
  const actual = goldenCases();

  return Object.entries(golden)
    .filter(([name, expected]) => actual[name] !== expected)
    .map(([name, expected]) => ({ name, expected, actual: actual[name] }));
}
