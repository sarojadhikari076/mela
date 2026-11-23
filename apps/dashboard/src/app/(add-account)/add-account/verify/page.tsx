import { Paragraph } from '@heroui/react';
import { PageTitle } from '@mela/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { TwoFactorChallenge } from '../../../../components/auth/two-factor-challenge';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth.verify');

  return { title: `${t('metaTitle')} · Mela` };
}

/** The second step for an account with two-step verification, being added beside another. */
export default async function AddAccountVerifyPage() {
  const t = await getTranslations('auth.verify');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <PageTitle density="app">{t('heading')}</PageTitle>
        <Paragraph>{t('lead')}</Paragraph>
      </div>

      <TwoFactorChallenge next="/" adding />
    </div>
  );
}
