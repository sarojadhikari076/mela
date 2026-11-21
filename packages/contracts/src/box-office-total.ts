import type { z } from 'zod';

import type { BoxOfficeEvent } from './box-office.js';
import type { moneySchema } from './catalog.js';
import type { SmsCountry } from './phone.js';

type Money = z.infer<typeof moneySchema>;

/** What a box office sale comes to on the seller's screen, before the server says. */
export type BoxOfficeTotal = {
  /** The tickets alone, at their all-in prices. */
  ticketsMinor: number;
  /** What texting the tickets to the number's country adds. */
  smsFee: Money;
  /** What to ask the buyer for. */
  total: Money;
};

type TextTo = { phone: string; phoneCountry: SmsCountry };

/**
 * What the seller asks for (decision 456): the tickets at their all-in prices, and the SMS fee for
 * the number's country when the tickets are texted. For the screen only: the server prices the
 * sale, and its figure, on the confirmation, is the one that counts. Both doors use it, so the web
 * door and Mela Business ask for the same.
 */
export function boxOfficeTotal(
  event: Pick<BoxOfficeEvent, 'tickets' | 'homeCountry' | 'smsFeeAtHome' | 'smsFeeAbroad'>,
  quantities: Readonly<Record<string, number>>,
  { phone, phoneCountry }: TextTo,
): BoxOfficeTotal {
  const ticketsMinor = event.tickets.reduce(
    (sum, { ticketTypeId, price }) => sum + price.amountMinor * (quantities[ticketTypeId] ?? 0),
    0,
  );
  const smsFee = phoneCountry === event.homeCountry ? event.smsFeeAtHome : event.smsFeeAbroad;
  const isTexted = phone.trim() !== '' && ticketsMinor > 0;

  return {
    ticketsMinor,
    smsFee,
    total: { ...smsFee, amountMinor: ticketsMinor + (isTexted ? smsFee.amountMinor : 0) },
  };
}
