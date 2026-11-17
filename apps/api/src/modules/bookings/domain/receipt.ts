import type { Language, PaymentMethod } from '@mela/contracts';
import {
  bikramSambatFor,
  formatDateIn,
  formatMoney,
  formatTimeIn,
  inNepaliDigits,
  LANGUAGE_LOCALES,
  NEPAL_TIME_ZONE,
} from '@mela/i18n';

import { amountInWords } from './receipt-amount-words.js';

/**
 * A venue's receipt for money it has seen arrive (decisions 664 and 723), as the family's link
 * and its PDF lay it out, in Nepali or English: the venue's own number for it in its receipt
 * series, the day in Bikram Sambat with AD beside it, the amount in figures and words, who paid,
 * how, who took it and the venue's own bill number. It says plainly that it is not a VAT bill,
 * which only the venue's own bill book can issue. Pure: the caller reads the facts.
 */
export type ReceiptFacts = {
  venueName: string;
  fiscalYear: string;
  number: number;
  /** When the cashier confirmed the money had arrived, which is when the receipt was issued. */
  receivedAt: Date;
  amountMinor: number;
  currency: string;
  method: PaymentMethod;
  reference: string | null;
  venueBillNumber: string | null;
  receivedFrom: string;
  cashierName: string;
  bookingCode: string;
  hallName: string;
  /** An AD calendar day, `YYYY-MM-DD`. */
  functionOn: string;
  /** After this receipt. */
  paidToDateMinor: number;
  /** Null until the booking has a schedule, so nobody knows the whole. */
  balanceMinor: number | null;
  voided: { reason: string; at: Date } | null;
};

export type ReceiptDocument = {
  language: Language;
  title: string;
  venueName: string;
  number: string;
  issuedBs: string;
  issuedAd: string;
  amount: string;
  amountInWords: string;
  /** Label and value, in the order the receipt lists them; a fact the venue didn't give is left out. */
  rows: { label: string; value: string }[];
  notice: string;
  voided: string | null;
};

type Words = {
  title: string;
  receivedFrom: string;
  paidBy: string;
  reference: string;
  billNumber: string;
  receivedBy: string;
  booking: string;
  function: string;
  paidSoFar: string;
  stillToPay: string;
  methods: Record<PaymentMethod, string>;
  notice: (venue: string) => string;
  voided: (reason: string) => string;
};

const WORDS: Record<Language, Words> = {
  en: {
    title: 'Receipt',
    receivedFrom: 'Received from',
    paidBy: 'Paid by',
    reference: 'Reference',
    billNumber: 'Venue’s bill number',
    receivedBy: 'Received by',
    booking: 'Booking',
    function: 'Function',
    paidSoFar: 'Paid so far',
    stillToPay: 'Still to pay',
    methods: { CASH: 'Cash', QR: 'QR', BANK: 'Bank transfer', CHEQUE: 'Cheque', WALLET: 'Wallet' },
    notice: (venue) =>
      `This is a receipt, not a VAT bill. ${venue} issues its VAT bill from its own bill book.`,
    voided: (reason) => `Void: ${reason}`,
  },
  ne: {
    title: 'रसिद',
    receivedFrom: 'बुझिलिएको',
    paidBy: 'भुक्तानी माध्यम',
    reference: 'सन्दर्भ',
    billNumber: 'बिल नं.',
    receivedBy: 'बुझिलिने',
    booking: 'बुकिङ',
    function: 'समारोह',
    paidSoFar: 'हालसम्म भुक्तानी',
    stillToPay: 'बाँकी',
    methods: { CASH: 'नगद', QR: 'क्यूआर', BANK: 'बैंक', CHEQUE: 'चेक', WALLET: 'वालेट' },
    notice: (venue) => `यो रसिद हो, भ्याट बिल होइन। ${venue} ले भ्याट बिल आफ्नै बिल बुकबाट दिन्छ।`,
    voided: (reason) => `रद्द: ${reason}`,
  },
};

const zone = (language: Language) => ({ timeZone: NEPAL_TIME_ZONE, language });

export function receiptDocument(facts: ReceiptFacts, language: Language): ReceiptDocument {
  const words = WORDS[language];
  const money = (amountMinor: number) =>
    formatMoney(
      { amountMinor, currency: facts.currency },
      language === 'ne' ? LANGUAGE_LOCALES.ne : undefined,
    );
  const digits = (value: string) => (language === 'ne' ? inNepaliDigits(value) : value);
  const number = digits(`${facts.fiscalYear}-${String(facts.number).padStart(4, '0')}`);
  const functionDay = `${facts.functionOn}T00:00:00+05:45`;
  const functionBs = bikramSambatFor(functionDay, zone(language)) ?? '';
  const functionAd = formatDateIn(functionDay, zone(language));
  const rows: { label: string; value: string | null }[] = [
    { label: words.receivedFrom, value: facts.receivedFrom },
    { label: words.paidBy, value: words.methods[facts.method] },
    { label: words.reference, value: facts.reference },
    { label: words.billNumber, value: facts.venueBillNumber },
    { label: words.receivedBy, value: facts.cashierName },
    { label: words.booking, value: facts.bookingCode },
    { label: words.function, value: `${functionBs} (${functionAd}), ${facts.hallName}` },
    { label: words.paidSoFar, value: money(facts.paidToDateMinor) },
    {
      label: words.stillToPay,
      value: facts.balanceMinor === null ? null : money(facts.balanceMinor),
    },
  ];

  return {
    language,
    title: words.title,
    venueName: facts.venueName,
    number,
    issuedBs: bikramSambatFor(facts.receivedAt, zone(language)) ?? '',
    issuedAd: `${formatDateIn(facts.receivedAt, zone(language))}, ${formatTimeIn(facts.receivedAt, zone(language))}`,
    amount: money(facts.amountMinor),
    amountInWords: amountInWords(facts.amountMinor, language),
    rows: rows.flatMap(({ label, value }) => (value ? [{ label, value }] : [])),
    notice: words.notice(facts.venueName),
    voided: facts.voided ? words.voided(facts.voided.reason) : null,
  };
}
