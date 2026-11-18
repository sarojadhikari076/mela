import { listEventsQuerySchema, roleCan, type Language } from '@mela/contracts';
import { formatDayMonthIn, eventWhen } from '@mela/i18n';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import { EventsBrowser } from '../../../components/events/events-browser';
import { EVENTS_VIEW_COOKIE } from '../../../lib/event-view';
import { readListParams, type ListQuery } from '../../../lib/list-params';
import { getEvents } from '../../../lib/server/event-directory';
import { getSalesByEvent } from '../../../lib/server/sales';
import { getActiveMembership } from '../../../lib/server/session';
import { ListScope } from '../../../shared/data/list-scope';
import { PageHeader } from '../../../shared/shell/page-header';
import { ListTemplate } from '../../../shared/templates/list-template';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('events');

  return { title: `${t('metaTitle')} · Mela` };
}

type DatePartArgs = { startsAt: string; timezone: string };

function datePart(
  { startsAt, timezone }: DatePartArgs,
  option: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat('en-GB', { ...option, timeZone: timezone }).format(
    new Date(startsAt),
  );
}

/**
 * The card's day and month. Nepali is written by `@mela/i18n`, never by `Intl` (decision 440):
 * its day-and-month, "मार्च २०", is split into the badge's two lines.
 */
function dayAndMonth(event: DatePartArgs, language: Language) {
  if (language === 'ne') {
    const [month = '', day = ''] = formatDayMonthIn(event.startsAt, {
      timeZone: event.timezone,
      language,
    }).split(' ');

    return { dayLabel: day, monthLabel: month };
  }

  return {
    dayLabel: datePart(event, { day: 'numeric' }),
    monthLabel: datePart(event, { month: 'short' }),
  };
}

export type EventsPageProps = {
  searchParams: Promise<ListQuery>;
};

export default async function EventsPage({ searchParams }: EventsPageProps) {
  const organization = await getActiveMembership();

  if (!organization) {
    redirect('/organizations/new');
  }

  const query = readListParams(listEventsQuerySchema, await searchParams);
  const [events, sales, cookieStore, language, t] = await Promise.all([
    getEvents(organization.id, query),
    getSalesByEvent(organization.id),
    cookies(),
    getLocale(),
    getTranslations('events'),
  ]);
  const salesOf = new Map(sales?.items.map((row) => [row.eventId, row]));

  return (
    <ListTemplate>
      <PageHeader title={t('title')} description={t('description')} />
      <ListScope>
        <EventsBrowser
          canEdit={roleCan(organization.role, 'write', 'Event')}
          defaultView={cookieStore.get(EVENTS_VIEW_COOKIE)?.value === 'table' ? 'table' : 'cards'}
          isFiltered={Boolean(query.q ?? query.status)}
          page={{
            ...events,
            items: events.items.map((event) => ({
              ...event,
              startsLabel: eventWhen(event.startsAt, {
                timeZone: event.timezone,
                language,
              }).text,
              ...dayAndMonth(event, language),
              sales: salesOf.get(event.id) ?? null,
            })),
          }}
          showSales={sales !== null}
        />
      </ListScope>
    </ListTemplate>
  );
}
