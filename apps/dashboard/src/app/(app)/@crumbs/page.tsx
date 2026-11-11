import { useTranslations } from 'next-intl';

import { PageBreadcrumbs } from '../../../shared/shell/page-breadcrumbs';

export default function HomeCrumbs() {
  const t = useTranslations('nav');

  return <PageBreadcrumbs items={[{ label: t('home') }]} />;
}
