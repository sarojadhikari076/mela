import { buttonVariants } from '@heroui/react';
import { StatusScreen } from '@mela/ui';
import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';

import { SiteChrome } from '../../components/site-chrome';
import { Link } from '../../i18n/navigation';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('site.notFound');

  return { title: t('metaTitle') };
}

export default function NotFound() {
  const t = useTranslations('site.notFound');

  // Rendered outside every shell, so it brings the site's own.
  return (
    <SiteChrome>
      <StatusScreen
        actions={
          <Link className={buttonVariants()} href="/">
            {t('action')}
          </Link>
        }
        code="404"
        isFullPage={false}
        title={t('title')}
      >
        {t('body')}
      </StatusScreen>
    </SiteChrome>
  );
}
