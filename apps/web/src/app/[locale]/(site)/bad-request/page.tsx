import { buttonVariants } from '@heroui/react';
import { StatusScreen } from '@mela/ui';
import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';

import { Link } from '../../../../i18n/navigation';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('site.badRequest');

  return { title: t('metaTitle') };
}

/** Where an address that can't be right lands, such as a cut-off checkout link. */
export default function BadRequest() {
  const t = useTranslations('site.badRequest');

  return (
    <StatusScreen
      actions={
        <Link className={buttonVariants()} href="/">
          {t('action')}
        </Link>
      }
      code="400"
      isFullPage={false}
      title={t('title')}
    >
      {t('body')}
    </StatusScreen>
  );
}
