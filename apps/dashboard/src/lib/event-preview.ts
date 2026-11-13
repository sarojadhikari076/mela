import {
  isPubliclyListed,
  REFUND_POLICIES,
  type CategoryView,
  type CurrencyCode,
  type EventView,
  type Language,
  type TicketTypeView,
} from '@mela/contracts';
import { eventWhen, formatMoney, type EventDate } from '@mela/i18n';
import { money, quoteTicket, type FeeSchedule } from '@mela/pricing';
import type { EventPageContent, EventPageSection } from '@mela/ui';
import type { useTranslations } from 'next-intl';

import { wallClockToInstant } from './event-times';
import type { EventLabelWords } from './labels/event-status';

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

/** The `eventPreview` messages, from `useTranslations` or `getTranslations`, which type alike. */
export type PreviewWords = ReturnType<typeof useTranslations<'eventPreview'>>;

/** What the preview is said in: its own words, the event's labels, and the account's language. */
export type PreviewLanguage = { t: PreviewWords; labels: EventLabelWords; language: Language };

/** The states a buyer is told about, in place of a quantity picker. */
const NOTED_STATES = [
  'SOLD_OUT',
  'ENDED',
  'PAUSED',
  'SCHEDULED',
  'WAITING_FOR_RELEASE',
] as const satisfies readonly TicketTypeView['salesState'][];

function stateNote(state: TicketTypeView['salesState'], { t }: PreviewLanguage): string | null {
  const noted = NOTED_STATES.find((each) => each === state);

  return noted ? t(`state.${noted}`) : null;
}

function describeWhen(
  wallClock: string,
  timezone: string,
  { t, language }: PreviewLanguage,
): EventDate {
  try {
    return eventWhen(wallClockToInstant(wallClock, timezone), { timeZone: timezone, language });
  } catch {
    return { text: t('dateTbc'), also: null };
  }
}

function describeRefunds(
  { refundPolicy, refundPolicyDetails }: PreviewValues,
  { t, labels }: PreviewLanguage,
): string {
  if (refundPolicy === 'CUSTOM') {
    return refundPolicyDetails || t('notWritten');
  }

  const policy = REFUND_POLICIES.find((each) => each === refundPolicy);

  return policy ? labels(`refundPolicy.${policy}`) : t('notChosen');
}

/** "18 and over" for an age as typed, which is only a number once the form would accept it. */
function describeAge(minimumAge: string, { t }: PreviewLanguage): string {
  if (!minimumAge) {
    return t('allAges');
  }

  return /^\d+$/.test(minimumAge) ? t('ageAndOver', { age: Number(minimumAge) }) : minimumAge;
}

/** The unsaved form, plus what the live event already knows, as one preview renders from. */
export type BuildEventPageArgs = {
  values: PreviewValues;
  event: Pick<EventView, 'coverImageUrl' | 'logoImageUrl'>;
  organiser: string;
  categories: readonly CategoryView[];
  tickets: readonly TicketTypeView[];
  savedWhen?: EventDate;
  words: PreviewLanguage;
  /** The organisation's fee in a currency, as checkout charges it (decision 494). */
  feeScheduleFor: (currency: CurrencyCode) => FeeSchedule;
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
  words,
  feeScheduleFor,
}: BuildEventPageArgs): EventPageContent & {
  fromPrice: string | null;
  sections: EventPageSection[];
} {
  const listed = tickets.filter(isPubliclyListed);
  const allIn = (ticket: TicketTypeView) =>
    quoteTicket(ticket.price.amountMinor, values.feeMode, feeScheduleFor(ticket.price.currency))
      .buyerPaysMinor;
  const display = (ticket: TicketTypeView, amountMinor: number) =>
    formatMoney(money(amountMinor, ticket.price.currency));
  const priceOf = (ticket: TicketTypeView) => {
    if (ticket.kind === 'FREE') {
      return words.t('free');
    }

    const price = display(ticket, allIn(ticket));

    return ticket.kind === 'DONATION' ? words.t('fromPrice', { price }) : price;
  };
  const cheapest = listed
    // READY is a draft's on-sale ticket, so the preview says what going live would show.
    .filter(({ salesState }) => salesState === 'ON_SALE' || salesState === 'READY')
    .toSorted((a, b) => allIn(a) - allIn(b))[0];

  return {
    name: values.name || words.t('nameFallback'),
    summary: values.summary,
    description: values.description,
    coverImageUrl: event.coverImageUrl,
    logoImageUrl: event.logoImageUrl,
    organiser,
    when: savedWhen ?? describeWhen(values.startsAt, values.timezone, words),
    venue: values.venueName,
    address: [values.venueAddress, values.city].filter((part) => part !== '').join(', '),
    fromPrice: cheapest
      ? cheapest.kind === 'FREE'
        ? words.t('free')
        : words.t('fromAllIn', { price: display(cheapest, allIn(cheapest)) })
      : null,
    facts: [
      { label: words.t('age'), value: describeAge(values.minimumAge, words) },
      { label: words.t('refunds'), value: describeRefunds(values, words) },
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
                availability: stateNote(ticket.salesState, words),
              })),
            },
          ];
    }),
  };
}
