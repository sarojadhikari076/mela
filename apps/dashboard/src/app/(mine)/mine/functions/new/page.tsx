import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { StartFunction } from '../../../../../components/functions/function-start';
import { AddMobile } from '../../../../../components/mine/add-mobile';
import { getMyMobiles } from '../../../../../lib/server/functions';
import { PageHeader } from '../../../../../shared/shell/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions');

  return { title: `${t('start')} · Mela` };
}

/**
 * Starting a function (A3). Its host is a mobile (decision 1124), so an account with none proves
 * one first, on this page.
 */
export default async function NewFunctionPage() {
  const [mobiles, t] = await Promise.all([getMyMobiles(), getTranslations('functions')]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('start')} />
      {mobiles.length === 0 ? <AddMobile /> : <StartFunction />}
    </div>
  );
}
