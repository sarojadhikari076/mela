import { Calendar, Receipt } from '@gravity-ui/icons';
import { includesLine, languageOf } from '@mela/contracts';
import { addDays, dateInNepal } from '@mela/i18n';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import { MoneyDueList, TakingsTable } from '../../../../components/bookings/venue-money';
import { getMoneyDue, getTakings } from '../../../../lib/server/bookings';
import { getActiveMembership } from '../../../../lib/server/session';
import { readTakingsRange, TAKINGS_RANGES, takingsDays } from '../../../../lib/takings-range';
import { LinkSegmented } from '../../../../shared/link-segmented';
import { PageHeader } from '../../../../shared/shell/page-header';
import { UrlTabs } from '../../../../shared/url-tabs';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('money.page');

  return { title: `${t('title')} · Mela` };
}

/** A week ahead, the money due a palace plans its week around. */
const WEEK = 7;

type VenueMoneyPageProps = { searchParams: Promise<Record<string, string | undefined>> };

/**
 * A venue's takings (doc 22, P1f; renamed and given a range in decision 825): what each cashier
 * took today, this week or this month, to count the till and the account against, and what
 * bookings owe in the week ahead, overdue first, each with a reminder to send. Phone first.
 */
export default async function VenueMoneyPage({ searchParams }: VenueMoneyPageProps) {
  const organization = await getActiveMembership();

  if (!organization || !includesLine(organization.offers, 'venue')) {
    notFound();
  }

  const today = dateInNepal(new Date());
  const range = readTakingsRange((await searchParams).range);
  const { from, to } = takingsDays(range, today);
  const [t, locale, takings, due] = await Promise.all([
    getTranslations('money.page'),
    getLocale(),
    getTakings(organization.id, from, to),
    getMoneyDue(organization.id, addDays(today, WEEK)),
  ]);

  if (!takings || !due) {
    notFound();
  }

  const language = languageOf(locale);
  const ranges = (
    <LinkSegmented
      label={t('rangeLabel')}
      segments={TAKINGS_RANGES.map((each) => ({
        href: each === 'today' ? '/venue/money' : `/venue/money?range=${each}`,
        label: t(`range.${each}`),
        isCurrent: each === range,
      }))}
    />
  );

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <PageHeader title={t('title')} />
      <UrlTabs
        fallback="takings"
        label={t('title')}
        tabs={[
          {
            id: 'takings',
            label: t('takings'),
            icon: <Receipt aria-hidden className="size-4" />,
            content: (
              <TakingsTable language={language} range={range} ranges={ranges} takings={takings} />
            ),
          },
          {
            id: 'due',
            label: t('due'),
            icon: <Calendar aria-hidden className="size-4" />,
            content: <MoneyDueList due={due} language={language} venueName={organization.name} />,
          },
        ]}
      />
    </div>
  );
}
