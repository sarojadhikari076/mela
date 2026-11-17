import { Calendar, Receipt } from '@gravity-ui/icons';
import { includesLine, languageOf } from '@mela/contracts';
import { addDays, dateInNepal } from '@mela/i18n';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import { MoneyDueList, TakingsList } from '../../../../components/bookings/venue-money';
import { getMoneyDue, getTakings } from '../../../../lib/server/bookings';
import { getActiveMembership } from '../../../../lib/server/session';
import { PageHeader } from '../../../../shared/shell/page-header';
import { UrlTabs } from '../../../../shared/url-tabs';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('money.page');

  return { title: `${t('title')} · Mela` };
}

/** A week ahead, the money due a palace plans its week around. */
const WEEK = 7;

/**
 * A venue's money (doc 22, P1f): today's takings by cashier, to count the till against, and what
 * bookings owe in the week ahead, overdue first. Phone first.
 */
export default async function VenueMoneyPage() {
  const organization = await getActiveMembership();

  if (!organization || !includesLine(organization.offers, 'venue')) {
    notFound();
  }

  const today = dateInNepal(new Date());
  const [t, locale, takings, due] = await Promise.all([
    getTranslations('money.page'),
    getLocale(),
    getTakings(organization.id, today, today),
    getMoneyDue(organization.id, addDays(today, WEEK)),
  ]);

  if (!takings || !due) {
    notFound();
  }

  const language = languageOf(locale);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader description={t('description')} title={t('title')} />
      <UrlTabs
        fallback="takings"
        label={t('title')}
        tabs={[
          {
            id: 'takings',
            label: t('takings'),
            icon: <Receipt aria-hidden className="size-4" />,
            content: <TakingsList language={language} takings={takings} />,
          },
          {
            id: 'due',
            label: t('due'),
            icon: <Calendar aria-hidden className="size-4" />,
            content: <MoneyDueList due={due} language={language} />,
          },
        ]}
      />
    </div>
  );
}
