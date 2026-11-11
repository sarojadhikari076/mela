import { Heading, Paragraph } from '@heroui/react';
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
        <Heading level={1} className="text-2xl">
          {t('heading')}
        </Heading>
        <Paragraph>{t('lead')}</Paragraph>
      </div>

      <ResetPasswordForm />
    </div>
  );
}
