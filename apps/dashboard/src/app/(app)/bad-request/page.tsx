import { StatusScreen } from '@mela/ui';
import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';

import { ButtonLink } from '../../../shared/button-link';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('errors.badRequest');

  return { title: `${t('metaTitle')} · Mela` };
}

/** Where an address that can't be right lands, such as a cut-off event link. */
export default function BadRequest() {
  const t = useTranslations('errors.badRequest');

  return (
    <StatusScreen
      actions={<ButtonLink href="/events">{t('action')}</ButtonLink>}
      code="400"
      isFullPage={false}
      title={t('title')}
    >
      {t('body')}
    </StatusScreen>
  );
}
