import { OCCASION_STATUSES, type OccasionStatus } from '@mela/contracts';
import type { Metadata, Route } from 'next';
import { getTranslations } from 'next-intl/server';

import { FunctionsList } from '../../../../components/functions/functions-list';
import { getFunctions } from '../../../../lib/server/functions';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions.mine');

  return { title: `${t('title')} · Mela` };
}

type FunctionsPageProps = { searchParams: Promise<{ status?: string; q?: string }> };

const statusOf = (value: string | undefined): OccasionStatus =>
  OCCASION_STATUSES.find((status) => status === value) ?? 'PLANNING';

/** A state's tab keeps the search. */
function tabHref(status: OccasionStatus, q: string | undefined): Route {
  const params = new URLSearchParams();

  if (status !== 'PLANNING') {
    params.set('status', status);
  }

  if (q) {
    params.set('q', q);
  }

  const query = params.toString();

  return query ? `/mine/functions?${query}` : '/mine/functions';
}

/**
 * The account's functions (ADR 0014, A3), read through the mobiles it proved (decision 1124):
 * planning first, then those done and cancelled, each a tab, searched by name.
 */
export default async function FunctionsPage({ searchParams }: FunctionsPageProps) {
  const { status: asked, q: typed } = await searchParams;
  const status = statusOf(asked);
  const q = typed?.trim().toLocaleLowerCase() || undefined;
  const [{ occasions }, t] = await Promise.all([getFunctions(), getTranslations('functions')]);
  const nameOf = ({ title, kind }: (typeof occasions)[number]) => title || t(`kind.${kind}`);
  const tabs = OCCASION_STATUSES.map((each) => ({
    href: tabHref(each, typed),
    label: t(`status.${each}`),
    count: occasions.filter((occasion) => occasion.status === each).length,
    isCurrent: each === status,
  }));
  const shown = occasions.filter(
    (occasion) =>
      occasion.status === status &&
      (q === undefined || nameOf(occasion).toLocaleLowerCase().includes(q)),
  );

  return (
    <FunctionsList
      functions={shown}
      hasAny={occasions.length > 0}
      isSearched={q !== undefined}
      status={status}
      tabs={tabs}
    />
  );
}
