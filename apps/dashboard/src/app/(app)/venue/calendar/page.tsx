import { LayoutCells } from '@gravity-ui/icons';
import { calendarQuerySchema, includesLine, roleCan } from '@mela/contracts';
import { bikramSambatOfDate, dateInNepal, isBikramSambatMonthKnown } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { CalendarMonth } from '../../../../components/bookings/calendar-month';
import { getVenueCalendar } from '../../../../lib/server/bookings';
import { getActiveMembership } from '../../../../lib/server/session';
import { ButtonLink } from '../../../../shared/button-link';
import { PageHeader } from '../../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('bookings.calendar');

  return { title: `${t('title')} · Mela` };
}

type CalendarPageProps = { searchParams: Promise<Record<string, string | undefined>> };

/** The month asked for, or this one in Nepal, as a BS year and month the calendar's table holds. */
function monthOf(params: Record<string, string | undefined>) {
  const asked = calendarQuerySchema.safeParse(params);

  if (asked.success && isBikramSambatMonthKnown(asked.data.year, asked.data.month)) {
    return asked.data;
  }

  const today = bikramSambatOfDate(dateInNepal(new Date()));

  return { year: today?.year ?? 2083, month: today?.month ?? 1 };
}

/**
 * A venue's calendar (doc 22, P1d): a Bikram Sambat month of halls by shift, saait days marked,
 * phone first. Only for an organisation that offers a venue (decision 670); event managers, owners
 * and admins hold from it, finance reads it (decision 671).
 */
export default async function CalendarPage({ searchParams }: CalendarPageProps) {
  const organization = await getActiveMembership();

  if (!organization || !includesLine(organization.offers, 'venue')) {
    notFound();
  }

  const { year, month } = monthOf(await searchParams);
  const [t, calendar] = await Promise.all([
    getTranslations('bookings.calendar'),
    getVenueCalendar(organization.id, year, month),
  ]);

  if (!calendar) {
    notFound();
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader description={t('description')} title={t('title')} />
      {calendar.halls.length === 0 || calendar.shifts.length === 0 ? (
        <EmptyState icon={LayoutCells} title={t('noHalls')}>
          {t('noHallsHint')}
          <div className="mt-3">
            <ButtonLink href="/venue">{t('addHalls')}</ButtonLink>
          </div>
        </EmptyState>
      ) : (
        <CalendarMonth
          calendar={calendar}
          canWrite={roleCan(organization.role, 'write', 'Booking')}
          organizationId={organization.id}
        />
      )}
    </div>
  );
}
