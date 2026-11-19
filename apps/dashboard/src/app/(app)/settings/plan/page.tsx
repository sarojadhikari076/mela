import { Problem } from '@mela/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { PlanAndLimits } from '../../../../components/settings/plan-and-limits';
import { getActiveMembership, getPlan } from '../../../../lib/server/session';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings.pages');

  return { title: `${t('plan')} · Mela` };
}

export default async function PlanPage() {
  const [errors, organization] = await Promise.all([
    getTranslations('errors.server'),
    getActiveMembership(),
  ]);
  const plan = organization ? await getPlan(organization.id).catch(() => null) : null;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      {organization && plan ? (
        <PlanAndLimits currency={organization.currency} plan={plan} />
      ) : (
        <Problem message={`${errors('title')}. ${errors('body')}`} />
      )}
    </div>
  );
}
