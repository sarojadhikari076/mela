import { FileText } from '@gravity-ui/icons';
import { includesLine } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import { EmptyState } from '@mela/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { FunctionList } from '../../../../components/bookings/function-list';
import { FUNCTION_RANGES, functionDays, readFunctionRange } from '../../../../lib/function-range';
import { getFunctionSheetDay } from '../../../../lib/server/function-sheets';
import { getActiveMembership } from '../../../../lib/server/session';
import { NavTabs } from '../../../../shared/nav-tabs';
import { PageHeader } from '../../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('venue.sheet');

  return { title: `${t('dayTitle')} · Mela` };
}

type FunctionsPageProps = { searchParams: Promise<Record<string, string | undefined>> };

/**
 * The functions to come (doc 22, P1h; a range since decision 826): this week, the next or this BS
 * month, a heading a day, so the kitchen and the floor see the week rather than one empty today.
 * Everyone who works a function reads it, door staff included, on a phone.
 */
export default async function FunctionsPage({ searchParams }: FunctionsPageProps) {
  const organization = await getActiveMembership();

  if (!organization || !includesLine(organization.offers, 'venue')) {
    notFound();
  }

  const range = readFunctionRange((await searchParams).range);
  const { from, to } = functionDays(range, dateInNepal(new Date()));
  const [t, days] = await Promise.all([
    getTranslations('venue.sheet'),
    getFunctionSheetDay(organization.id, { date: from, to }),
  ]);

  if (!days) {
    notFound();
  }

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <PageHeader title={t('dayTitle')} />
      <NavTabs
        label={t('rangeLabel')}
        tabs={FUNCTION_RANGES.map((each) => ({
          href: each === 'week' ? '/venue/functions' : `/venue/functions?range=${each}`,
          label: t(`range.${each}`),
          isCurrent: each === range,
        }))}
        variant="track"
      />
      {days.sheets.length === 0 ? (
        <EmptyState icon={FileText} title={t(`empty.${range}`)}>
          {t('emptyHint')}
        </EmptyState>
      ) : (
        <FunctionList sheets={days.sheets} />
      )}
    </div>
  );
}
