import { StatusScreen } from '@mela/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { ButtonLink } from '../../shared/button-link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('errors.notFound');

  return { title: `${t('metaTitle')} · Mela` };
}

/**
 * Inside Mine's shell, in the account's language: a function none of its mobiles is on is a 404,
 * the same as one that doesn't exist (decision 1124), and so is a co-host's that was taken back.
 */
export default async function MineNotFound() {
  const t = await getTranslations('errors.notFound');

  return (
    <StatusScreen
      actions={<ButtonLink href="/mine">{t('action')}</ButtonLink>}
      code="404"
      isFullPage={false}
      title={t('title')}
    >
      {t('body')}
    </StatusScreen>
  );
}
