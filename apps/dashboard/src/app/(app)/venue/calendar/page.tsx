import { LayoutCells } from '@gravity-ui/icons';
import { includesLine, roleCan } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { VenueCalendar } from '../../../../components/bookings/calendar/venue-calendar';
import { getVenueCalendar } from '../../../../lib/server/bookings';
import { getActiveMembership } from '../../../../lib/server/session';
import { readCalendarState } from '../../../../lib/venue-calendar';
import { ButtonLink } from '../../../../shared/button-link';
import { PageHeader } from '../../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('bookings.calendar');

  return { title: `${t('title')} · Mela` };
}

type CalendarPageProps = { searchParams: Promise<Record<string, string | undefined>> };

/**
 * A venue's calendar (doc 22, P1d; decision 820): a Bikram Sambat month of halls by shift, saait
 * days marked, one read a month. Only for an organisation that offers a venue (decision 670); event
 * managers, owners and admins hold from it, finance reads it (decision 671).
 */
export default async function CalendarPage({ searchParams }: CalendarPageProps) {
  const organization = await getActiveMembership();

  if (!organization || !includesLine(organization.offers, 'venue')) {
    notFound();
  }

  const state = readCalendarState(await searchParams, dateInNepal(new Date()));
  const [t, calendar] = await Promise.all([
    getTranslations('bookings.calendar'),
    getVenueCalendar(organization.id, state.year, state.month),
  ]);

  if (!calendar) {
    notFound();
  }

  if (calendar.halls.length === 0 || calendar.shifts.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t('title')} />
        <EmptyState icon={LayoutCells} title={t('noHalls')}>
          {t('noHallsHint')}
          <div className="mt-3">
            <ButtonLink href="/venue">{t('addHalls')}</ButtonLink>
          </div>
        </EmptyState>
      </div>
    );
  }

  return (
    <VenueCalendar
      key={`${String(calendar.year)}-${String(calendar.month)}`}
      calendar={calendar}
      canWrite={roleCan(organization.role, 'write', 'Booking')}
      initial={state}
      organizationId={organization.id}
    />
  );
}
