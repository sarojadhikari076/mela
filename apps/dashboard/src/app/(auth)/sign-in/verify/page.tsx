import { Heading, Paragraph } from '@heroui/react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { TwoFactorChallenge } from '../../../../components/auth/two-factor-challenge';
import { nextPage, type AuthParams } from '../../../../lib/auth-params';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth.verify');

  return { title: `${t('metaTitle')} · Mela` };
}

export type VerifyPageProps = { searchParams: Promise<AuthParams> };

export default async function VerifyPage({ searchParams }: VerifyPageProps) {
  const next = nextPage(await searchParams);
  const t = await getTranslations('auth.verify');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl">
          {t('heading')}
        </Heading>
        <Paragraph>{t('lead')}</Paragraph>
      </div>

      <TwoFactorChallenge next={next} />
    </div>
  );
}
