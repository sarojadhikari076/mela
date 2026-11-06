import {
  isPubliclyListed,
  type CategoryView,
  type EventView,
  type TicketTypeView,
} from '@ticketpulse/contracts';
import { formatDateTime, formatMoney } from '@ticketpulse/i18n';
import { money, quoteTicket, STANDARD_FEE_SCHEDULE } from '@ticketpulse/pricing';
import type { EventPageContent, EventPageSection } from '@ticketpulse/ui';

import { wallClockToInstant } from './event-times';
import { REFUND_POLICY_LABELS } from './labels/event-status';

type PreviewValues = Pick<
  EventView,
  'name' | 'summary' | 'description' | 'venueName' | 'venueAddress' | 'city' | 'timezone'
> & {
  feeMode: EventView['feeMode'];
  startsAt: string;
  minimumAge: string;
  refundPolicy: string;
  refundPolicyDetails: string;
};

const STATE_NOTES: Partial<Record<TicketTypeView['salesState'], string>> = {
  SOLD_OUT: 'Sold out',
  ENDED: 'Sales ended',
  PAUSED: 'Sales paused',
  SCHEDULED: 'Not on sale yet',
  WAITING_FOR_RELEASE: 'On sale when the ticket before it sells out',
};

function describeWhen(wallClock: string, timezone: string): string {
  try {
    return formatDateTime(wallClockToInstant(wallClock, timezone), { timeZone: timezone });
  } catch {
    return 'Date to be confirmed';
  }
}

function describeRefunds({ refundPolicy, refundPolicyDetails }: PreviewValues): string {
  if (refundPolicy === 'CUSTOM') {
    return refundPolicyDetails || 'Not written yet';
  }

  return (
    Object.entries(REFUND_POLICY_LABELS).find(([key]) => key === refundPolicy)?.[1] ??
    'Not chosen yet'
  );
}

/** The unsaved form, plus what the live event already knows, as one preview renders from. */
export type BuildEventPageArgs = {
  values: PreviewValues;
  event: Pick<EventView, 'coverImageUrl' | 'logoImageUrl'>;
  organiser: string;
  categories: readonly CategoryView[];
  tickets: readonly TicketTypeView[];
  savedWhen?: string;
};

/**
 * Prices are worked out here because the fee choice may not be saved yet. The API still prices
 * every real sale. Option price changes aren't counted, as they aren't in the "from" price (doc 16).
 */
export function buildEventPage({
  values,
  event,
  organiser,
  categories,
  tickets,
  savedWhen,
}: BuildEventPageArgs): EventPageContent & {
  fromPrice: string | null;
  sections: EventPageSection[];
} {
  const listed = tickets.filter(isPubliclyListed);
  const allIn = ({ price: { amountMinor } }: TicketTypeView) =>
    quoteTicket(amountMinor, values.feeMode, STANDARD_FEE_SCHEDULE).buyerPaysMinor;
  const display = (ticket: TicketTypeView, amountMinor: number) =>
    formatMoney(money(amountMinor, ticket.price.currency));
  const priceOf = (ticket: TicketTypeView) => {
    if (ticket.kind === 'FREE') {
      return 'Free';
    }

    return `${ticket.kind === 'DONATION' ? 'From ' : ''}${display(ticket, allIn(ticket))}`;
  };
  const cheapest = listed
    // READY is a draft's on-sale ticket, so the preview says what going live would show.
    .filter(({ salesState }) => salesState === 'ON_SALE' || salesState === 'READY')
    .toSorted((a, b) => allIn(a) - allIn(b))[0];

  return {
    name: values.name || 'Your event name',
    summary: values.summary,
    description: values.description,
    coverImageUrl: event.coverImageUrl,
    logoImageUrl: event.logoImageUrl,
    organiser,
    when: savedWhen ?? describeWhen(values.startsAt, values.timezone),
    venue: values.venueName,
    address: [values.venueAddress, values.city].filter((part) => part !== '').join(', '),
    fromPrice: cheapest
      ? cheapest.kind === 'FREE'
        ? 'Free'
        : `From ${display(cheapest, allIn(cheapest))}, all fees included`
      : null,
    facts: [
      { label: 'Age', value: values.minimumAge ? `${values.minimumAge} and over` : 'All ages' },
      { label: 'Refunds', value: describeRefunds(values) },
    ],
    sections: categories.flatMap(({ id, name }) => {
      const inCategory = listed.filter(({ categoryId }) => categoryId === id);

      return inCategory.length === 0
        ? []
        : [
            {
              title: name,
              tickets: inCategory.map((ticket) => ({
                id: ticket.id,
                name: ticket.name,
                description: ticket.description,
                price: priceOf(ticket),
                note: null,
                availability: STATE_NOTES[ticket.salesState] ?? null,
              })),
            },
          ];
    }),
  };
}
