import type { CategoryView, EventView, TicketTypeView } from '@ticketpulse/contracts';
import { formatDateTime, formatMoney } from '@ticketpulse/i18n';
import { money, quoteTicket, STANDARD_FEE_SCHEDULE } from '@ticketpulse/pricing';
import type { EventPageContent } from '@ticketpulse/ui';

import { REFUND_POLICY_LABELS } from './event-status';
import { wallClockToInstant } from './event-times';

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

/** What buyers can browse. Add-ons appear in checkout, and unlisted tickets need a link. */
function isListed({ status, saleMode, visibility, salesState }: TicketTypeView): boolean {
  if (status === 'ARCHIVED' || status === 'DRAFT' || saleMode !== 'STANDALONE') {
    return false;
  }

  return visibility === 'HIDDEN_WHEN_UNAVAILABLE'
    ? salesState !== 'SOLD_OUT' && salesState !== 'ENDED'
    : visibility === 'PUBLIC';
}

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

/**
 * Prices are worked out here because the fee choice may not be saved yet. The API still prices
 * every real sale. Option price changes aren't counted, as they aren't in the "from" price (doc 16).
 */
export function buildEventPage(
  values: PreviewValues,
  event: Pick<EventView, 'coverImageUrl'>,
  categories: readonly CategoryView[],
  tickets: readonly TicketTypeView[],
  savedWhen?: string,
): EventPageContent {
  const listed = tickets.filter(isListed);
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
    .filter(({ salesState }) => salesState !== 'SOLD_OUT' && salesState !== 'ENDED')
    .toSorted((a, b) => allIn(a) - allIn(b))[0];

  return {
    name: values.name || 'Your event name',
    summary: values.summary,
    description: values.description,
    coverImageUrl: event.coverImageUrl,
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
                note: STATE_NOTES[ticket.salesState] ?? null,
              })),
            },
          ];
    }),
  };
}
