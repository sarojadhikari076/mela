import type { EventView, Language, TicketTypeView } from '@mela/contracts';
import { formatEventWhen } from '@mela/i18n';
import type { useTranslations } from 'next-intl';

/** Formatted on the server, because browsers name timezones differently. */
export type BoardTicket = TicketTypeView & { timing: string | null; entry: string | null };

/** The `ticketTiming` messages, from `useTranslations` or `getTranslations`, which type alike. */
export type TicketTimingWords = ReturnType<typeof useTranslations<'ticketTiming'>>;

type TimingArgs = {
  tickets: TicketTypeView[];
  timeZone: string;
  t: TicketTimingWords;
  language: Language;
};

function describeTiming(ticket: TicketTypeView, { tickets, timeZone, t, language }: TimingArgs) {
  const { salesState, salesStartsAt, salesEndsAt, releaseAfterId } = ticket;
  const when = (instant: string) => formatEventWhen(instant, { timeZone, language });

  if (salesState === 'WAITING_FOR_RELEASE') {
    const earlier = tickets.find(({ id }) => id === releaseAfterId);

    return earlier ? t('after', { name: earlier.name }) : null;
  }

  if (salesStartsAt && salesState === 'SCHEDULED') {
    return t('onSale', { when: when(salesStartsAt) });
  }

  if (salesEndsAt && salesState === 'ENDED') {
    return t('ended', { when: when(salesEndsAt) });
  }

  return salesEndsAt ? t('salesEnd', { when: when(salesEndsAt) }) : null;
}

/** Each ticket with its sale dates said in the account's language, in the event's own time. */
export function toBoardTickets(
  tickets: TicketTypeView[],
  { timezone }: EventView,
  t: TicketTimingWords,
  language: Language,
): BoardTicket[] {
  const args = { tickets, timeZone: timezone, t, language };

  return tickets.map((ticket) => ({
    ...ticket,
    timing: describeTiming(ticket, args),
    entry: ticket.validFrom
      ? t('entryFrom', {
          when: formatEventWhen(ticket.validFrom, { timeZone: timezone, language }),
        })
      : null,
  }));
}
