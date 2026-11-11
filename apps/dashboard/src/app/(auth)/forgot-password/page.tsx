import { Heading, Paragraph } from '@heroui/react';
import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';

import { ForgotPasswordForm } from '../../../components/auth/forgot-password-form';
import { TextLink } from '../../../shared/text-link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auth.forgot');

  return { title: `${t('metaTitle')} · Mela` };
}

export default function ForgotPasswordPage() {
  const t = useTranslations('auth.forgot');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Heading level={1} className="text-2xl">
          {t('heading')}
        </Heading>
        <Paragraph>{t('lead')}</Paragraph>
      </div>

      <ForgotPasswordForm />

      <Paragraph size="sm">
        {t.rich('remembered', {
          link: (chunks) => <TextLink href="/sign-in">{chunks}</TextLink>,
        })}
      </Paragraph>
    </div>
  );
}
