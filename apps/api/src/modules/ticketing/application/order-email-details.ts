import {
  googleCalendarUrl,
  languageOf,
  SUPPORTED_CURRENCIES,
  type BrandColorId,
  type CalendarEvent,
  type EventView,
  type Language,
} from '@mela/contracts';
import { refundPolicyIn, type EmailSite, type OrderEmailProps } from '@mela/emails';
import { formatDate, formatEventDay, formatEventStart, formatMoney } from '@mela/i18n';
import { inCurrency } from '@mela/pricing';
import { z } from 'zod';

import type { OrderRecord } from '../../orders/index.js';
import type { TicketsRepository } from '../infrastructure/tickets.repository.js';

/** Enough to get a group in. Beyond this, a mail client would clip the message. */
export const MAX_TICKETS_IN_EMAIL = 20;

/** Who sells the event an email is about, and the colour it is accented with. */
export type Organiser = { name: string; brandColor: BrandColorId };

export type IssuedTicket = Awaited<ReturnType<TicketsRepository['listForOrder']>>[number];

const joined = (...parts: string[]) => parts.filter((part) => part !== '').join(', ');

/** Where an event is, as every buyer's email says it: the venue, its address, and the way there. */
export function whereOf({ venueName, venueAddress, city }: EventView) {
  const place = joined(venueName, venueAddress, city);

  return {
    place,
    venue: {
      venueName,
      venueAddress: joined(venueAddress, city),
      directionsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`,
    },
  };
}

/** Everything one confirmation email is rendered from. */
type OrderEmailArgs = {
  site: EmailSite;
  order: OrderRecord;
  event: EventView;
  organiser: Organiser;
  tickets: readonly IssuedTicket[];
  url: string;
  calendar: CalendarEvent;
};

/**
 * What a confirmation says, in the language the order was bought in (decision 440): its dates,
 * receipt and refund policy. Amounts stay as receipts write them, in either language.
 */
export function orderEmailDetails({
  site,
  order,
  event,
  organiser,
  tickets,
  url,
  calendar,
}: OrderEmailArgs): OrderEmailProps & { language: Language } {
  const language = languageOf(order.language);
  const { timezone: timeZone } = event;
  const money = inCurrency(z.enum(SUPPORTED_CURRENCIES).parse(order.currency));
  const shown = tickets.slice(0, MAX_TICKETS_IN_EMAIL);

  return {
    site,
    language,
    firstName: order.firstName,
    eventName: event.name,
    organiserName: organiser.name,
    brand: organiser.brandColor,
    imageUrl: event.coverImageUrl,
    when: formatEventStart(event.startsAt, { timeZone, language }),
    ...whereOf(event).venue,
    calendarUrl: googleCalendarUrl(calendar),
    orderCode: order.code,
    // In Nepali, with Nepal's own date beside it there, as every date a Nepali buyer reads is.
    paidOn:
      language === 'ne'
        ? formatEventDay(order.paidAt, { timeZone, language })
        : formatDate(order.paidAt),
    lines: order.items.map(({ nameSnapshot, quantity, choiceNames, ...item }) => ({
      name: nameSnapshot,
      quantity,
      choices: choiceNames,
      total: formatMoney(money(item.unitPriceMinor * quantity - item.discountMinor)),
    })),
    bookingFee: order.buyerFeeMinor > 0 ? formatMoney(money(order.buyerFeeMinor)) : null,
    vat: order.vatMinor > 0 ? formatMoney(money(order.vatMinor)) : null,
    total: formatMoney(money(order.totalMinor)),
    tickets: shown.map(({ id, name, manualCode, attendeeName }) => ({
      name,
      code: manualCode,
      imageId: id,
      holderName: attendeeName || null,
    })),
    ticketsLeftOut: tickets.length - shown.length,
    url,
    refundPolicy: refundPolicyIn(language, event),
    minimumAge: event.minimumAge,
    isGuest: order.kind === 'GUEST',
  };
}
