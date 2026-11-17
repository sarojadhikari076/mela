import type { Language } from '@mela/contracts';

/**
 * An amount in words, as a Nepali receipt or cheque writes it (decision 723): counted in lakh and
 * crore, in English or Nepali, with "only" at the end so nothing can be added after it. Nepali
 * has its own word for every number below a hundred, so they are listed, not built.
 */

const PAISA_PER_RUPEE = 100;

// prettier-ignore
const ENGLISH_ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen',
  'nineteen',
];
// prettier-ignore
const ENGLISH_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/** ० to ९९, as Nepali says each one. */
// prettier-ignore
const NEPALI_BELOW_HUNDRED = [
  'शून्य', 'एक', 'दुई', 'तीन', 'चार', 'पाँच', 'छ', 'सात', 'आठ', 'नौ',
  'दस', 'एघार', 'बाह्र', 'तेह्र', 'चौध', 'पन्ध्र', 'सोह्र', 'सत्र', 'अठार', 'उन्नाइस',
  'बीस', 'एक्काइस', 'बाइस', 'तेइस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताइस', 'अट्ठाइस', 'उनन्तीस',
  'तीस', 'एकतीस', 'बत्तीस', 'तेत्तीस', 'चौँतीस', 'पैँतीस', 'छत्तीस', 'सैँतीस', 'अठतीस', 'उनन्चालीस',
  'चालीस', 'एकचालीस', 'बयालीस', 'त्रिचालीस', 'चवालीस', 'पैँतालीस', 'छयालीस', 'सतचालीस', 'अठचालीस', 'उनन्चास',
  'पचास', 'एकाउन्न', 'बाउन्न', 'त्रिपन्न', 'चउन्न', 'पचपन्न', 'छपन्न', 'सन्ताउन्न', 'अन्ठाउन्न', 'उनन्साठी',
  'साठी', 'एकसट्ठी', 'बयसट्ठी', 'त्रिसट्ठी', 'चौसट्ठी', 'पैँसट्ठी', 'छयसट्ठी', 'सतसट्ठी', 'अठसट्ठी', 'उनन्सत्तरी',
  'सत्तरी', 'एकहत्तर', 'बहत्तर', 'त्रिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छयहत्तर', 'सतहत्तर', 'अठहत्तर', 'उनासी',
  'असी', 'एकासी', 'बयासी', 'त्रियासी', 'चौरासी', 'पचासी', 'छयासी', 'सतासी', 'अठासी', 'उनान्नब्बे',
  'नब्बे', 'एकानब्बे', 'बयानब्बे', 'त्रियानब्बे', 'चौरानब्बे', 'पन्चानब्बे', 'छयानब्बे', 'सन्तानब्बे', 'अन्ठानब्बे', 'उनान्सय',
];

type Words = {
  belowHundred: (n: number) => string;
  hundred: string;
  /** Between hundreds and what follows them: "and" in English, nothing in Nepali. */
  and: string;
  scales: { thousand: string; lakh: string; crore: string };
};

const ENGLISH: Words = {
  belowHundred: (n) => {
    if (n < 20) {
      return ENGLISH_ONES[n] ?? '';
    }

    const tens = ENGLISH_TENS[Math.floor(n / 10)] ?? '';

    return n % 10 === 0 ? tens : `${tens}-${ENGLISH_ONES[n % 10] ?? ''}`;
  },
  hundred: 'hundred',
  and: 'and',
  scales: { thousand: 'thousand', lakh: 'lakh', crore: 'crore' },
};

const NEPALI: Words = {
  belowHundred: (n) => NEPALI_BELOW_HUNDRED[n] ?? '',
  hundred: 'सय',
  and: '',
  scales: { thousand: 'हजार', lakh: 'लाख', crore: 'करोड' },
};

/** A whole number in words, with no "zero": crore, then lakh, thousand and hundreds. */
function countIn(n: number, words: Words): string[] {
  const crore = Math.floor(n / 10_000_000);
  const lakh = Math.floor(n / 100_000) % 100;
  const thousand = Math.floor(n / 1_000) % 100;
  const hundreds = n % 1_000;
  const parts: string[] = [];

  if (crore > 0) {
    // A hundred crore and more is counted again, as Nepal says "एक सय पचास करोड".
    parts.push(...countIn(crore, words), words.scales.crore);
  }

  for (const [amount, scale] of [
    [lakh, words.scales.lakh],
    [thousand, words.scales.thousand],
  ] as const) {
    if (amount > 0) {
      parts.push(words.belowHundred(amount), scale);
    }
  }

  if (hundreds >= 100) {
    parts.push(words.belowHundred(Math.floor(hundreds / 100)), words.hundred);
  }

  if (hundreds % 100 > 0) {
    if (parts.length > 0 && words.and) {
      parts.push(words.and);
    }

    parts.push(words.belowHundred(hundreds % 100));
  }

  return parts;
}

function numberIn(n: number, words: Words): string {
  return n === 0 ? words.belowHundred(0) : countIn(n, words).join(' ');
}

export function amountInWords(amountMinor: number, language: Language): string {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) {
    throw new RangeError('An amount in words is a whole number of paisa, not below zero');
  }

  const rupees = Math.floor(amountMinor / PAISA_PER_RUPEE);
  const paisa = amountMinor % PAISA_PER_RUPEE;

  if (language === 'ne') {
    const said = `${numberIn(rupees, NEPALI)} रुपैयाँ`;

    return `${paisa > 0 ? `${said} ${numberIn(paisa, NEPALI)} पैसा` : said} मात्र`;
  }

  const said = `${numberIn(rupees, ENGLISH)} ${rupees === 1 ? 'rupee' : 'rupees'}`;
  const whole = paisa > 0 ? `${said} and ${numberIn(paisa, ENGLISH)} paisa` : said;

  return `${whole.charAt(0).toUpperCase()}${whole.slice(1)} only`;
}
