import { Paragraph } from '@heroui/react';
import { PageTitle } from '@mela/ui';
import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';

import { ResetPasswordForm } from '../../../components/auth/reset-password-form';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth.reset');

  return { title: `${t('metaTitle')} · Mela` };
}

export default function ResetPasswordPage() {
  const t = useTranslations('auth.reset');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <PageTitle density="app">{t('heading')}</PageTitle>
        <Paragraph>{t('lead')}</Paragraph>
      </div>

      <ResetPasswordForm />
    </div>
  );
}
