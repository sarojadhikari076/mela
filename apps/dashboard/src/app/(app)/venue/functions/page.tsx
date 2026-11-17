import { ChevronLeft, ChevronRight } from '@gravity-ui/icons';
import { calendarDateSchema, includesLine, languageOf, roleCan } from '@mela/contracts';
import { addDays, dateInNepal } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import { FunctionSheetView } from '../../../../components/bookings/function-sheet';
import { adDay, bsDate } from '../../../../lib/booking-format';
import { getFunctionSheetDay } from '../../../../lib/server/function-sheets';
import { getActiveMembership } from '../../../../lib/server/session';
import { ButtonLink } from '../../../../shared/button-link';
import { PageHeader } from '../../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('venue.sheet');

  return { title: `${t('dayTitle')} · Mela` };
}

type FunctionsPageProps = { searchParams: Promise<Record<string, string | undefined>> };

/**
 * A day's functions, each as its sheet (doc 22, P1h; decision 680): what the kitchen, the
 * decorators and the floor work from, today unless another day is asked for. Everyone who works a
 * function reads it, door staff included, on a phone.
 */
export default async function FunctionsPage({ searchParams }: FunctionsPageProps) {
  const organization = await getActiveMembership();

  if (!organization || !includesLine(organization.offers, 'venue')) {
    notFound();
  }

  const asked = calendarDateSchema.safeParse((await searchParams).date);
  const date = asked.success ? asked.data : dateInNepal(new Date());
  const [t, language, day] = await Promise.all([
    getTranslations('venue.sheet'),
    getLocale().then(languageOf),
    getFunctionSheetDay(organization.id, date),
  ]);

  if (!day) {
    notFound();
  }

  const title = `${bsDate(date, language)} (${adDay(date, language)})`;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader description={t('dayIntro')} title={t('dayTitle')} />
      <nav aria-label={t('dayTitle')} className="flex items-center justify-between gap-2">
        <ButtonLink href={`/venue/functions?date=${addDays(date, -1)}`} variant="secondary">
          <ChevronLeft aria-label={t('previous')} />
        </ButtonLink>
        <span className="text-center font-medium">{title}</span>
        <ButtonLink href={`/venue/functions?date=${addDays(date, 1)}`} variant="secondary">
          <ChevronRight aria-label={t('next')} />
        </ButtonLink>
      </nav>
      {day.sheets.length === 0 ? (
        <EmptyState title={t('none', { day: title })} />
      ) : (
        day.sheets.map((sheet) => (
          <FunctionSheetView
            key={sheet.bookingId}
            canOpenBooking={roleCan(organization.role, 'read', 'Booking')}
            organizationId={organization.id}
            sheet={sheet}
          />
        ))
      )}
    </div>
  );
}
