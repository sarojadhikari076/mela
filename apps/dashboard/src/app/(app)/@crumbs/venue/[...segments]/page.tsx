import { languageOf } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { getLocale, getTranslations } from 'next-intl/server';

import { bsMonthTitle } from '../../../../../lib/booking-format';
import { calendarHref, readCalendarState } from '../../../../../lib/venue-calendar';
import { PageBreadcrumbs } from '../../../../../shared/shell/page-breadcrumbs';
import { RouteCrumbs } from '../../../../../shared/shell/route-crumbs';

export type VenueCrumbsProps = {
  params: Promise<{ segments: string[] }>;
  searchParams: Promise<Record<string, string | undefined>>;
};

/**
 * "Bookings › Sharma family": a venue page's trail starts at its own section. The calendar's ends
 * on the month it shows, "Calendar › Mangsir 2083" (decision 820), read from the same address.
 */
export default async function VenueCrumbs({ params, searchParams }: VenueCrumbsProps) {
  const { segments } = await params;

  if (segments.length === 1 && segments[0] === 'calendar') {
    const [t, locale, asked] = await Promise.all([
      getTranslations('nav'),
      getLocale(),
      searchParams,
    ]);
    const { year, month } = readCalendarState(asked, dateInNepal(new Date()));

    return (
      <PageBreadcrumbs
        items={[
          { label: t('calendar'), href: calendarHref({}) },
          { label: bsMonthTitle(year, month, languageOf(locale)) },
        ]}
      />
    );
  }

  return <RouteCrumbs from={1} segments={['venue', ...segments]} />;
}
