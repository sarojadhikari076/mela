import { getTranslations } from 'next-intl/server';

import { PageBreadcrumbs } from '../../../../../shared/shell/page-breadcrumbs';

export default async function ContactsCrumbs() {
  const t = await getTranslations('contacts');

  return <PageBreadcrumbs items={[{ label: t('title') }]} />;
}
