import { StatusScreen } from '@mela/ui';
import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';

import { ButtonLink } from '../shared/button-link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('errors.notFound');

  return { title: `${t('metaTitle')} · Mela` };
}

export default function NotFound() {
  const t = useTranslations('errors.notFound');

  return (
    <StatusScreen
      id="main"
      actions={<ButtonLink href="/">{t('action')}</ButtonLink>}
      code="404"
      title={t('title')}
    >
      {t('body')}
    </StatusScreen>
  );
}
