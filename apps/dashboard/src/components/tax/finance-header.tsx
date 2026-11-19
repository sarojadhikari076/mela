import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

import { financeTabs } from '../../lib/navigation';
import { NavTabs } from '../../shared/nav-tabs';
import { PageHeader } from '../../shared/shell/page-header';

export type FinanceHeaderProps = { currency: string; actions?: ReactNode };

/**
 * Finance's title and its tabs: the overview, payouts, and Nepal's entertainment tax (decision
 * 469) for a rupee organisation. Each tab keeps the route it always had (decision 742).
 */
export async function FinanceHeader({ currency, actions }: FinanceHeaderProps) {
  const [t, nav] = await Promise.all([getTranslations('finance'), getTranslations('nav')]);

  return (
    // The title is 8px over the tabs, as every title with tabs under it is (decision 901).
    <div className="flex flex-col gap-2">
      <PageHeader actions={actions} title={t('title')} />
      <NavTabs
        label={nav('financePages')}
        tabs={financeTabs(currency === 'NPR').map(({ href, label }) => ({
          href,
          label: nav(label),
        }))}
      />
    </div>
  );
}
