import { occasionCan } from '@mela/contracts';
import type { Route } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { FunctionConsoleHeader } from '../../../../../components/functions/function-console-header';
import { FunctionProvider } from '../../../../../components/functions/function-context';
import { getFunction } from '../../../../../lib/server/functions';
import { NavTabs } from '../../../../../shared/nav-tabs';

type FunctionTab = 'overview' | 'plan' | 'guests' | 'money' | 'people' | 'booking';

export type FunctionLayoutProps = {
  params: Promise<{ occasionId: string }>;
  children: ReactNode;
};

/**
 * One function's console in Mine (ADR 0014, A3), as an event's is an organiser's: the function
 * read once on the server through the account's mobiles (decision 1124), its header, and its
 * pages as tabs. Money shows to a member given the vendors or the money; a palace booking's
 * function has its booking as well. A function none of the account's mobiles is on is a 404.
 */
export default async function FunctionLayout({ params, children }: FunctionLayoutProps) {
  const { occasionId } = await params;
  const [occasion, t] = await Promise.all([
    getFunction(occasionId),
    getTranslations('functions.mine.tabs'),
  ]);

  if (!occasion) {
    notFound();
  }

  const base = `/mine/functions/${occasion.id}`;
  const seesMoney =
    occasionCan(occasion.access, 'VENDORS') || occasionCan(occasion.access, 'MONEY');
  const pages: FunctionTab[] = [
    'overview',
    'plan',
    ...(occasionCan(occasion.access, 'GUESTS') ? (['guests'] as const) : []),
    ...(seesMoney ? (['money'] as const) : []),
    'people',
    ...(occasion.venueBooked ? (['booking'] as const) : []),
  ];

  return (
    <FunctionProvider occasion={occasion}>
      <div className="flex flex-col gap-2">
        <FunctionConsoleHeader />
        <NavTabs
          label={t('label')}
          tabs={pages.map((page) => ({
            href: (page === 'overview' ? base : `${base}/${page}`) as Route,
            label: t(page),
          }))}
        />
        <div className="mt-4 flex min-w-0 flex-col gap-6">{children}</div>
      </div>
    </FunctionProvider>
  );
}
