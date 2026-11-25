import { getTranslations } from 'next-intl/server';

import { PageBreadcrumbs } from '../../../../../../shared/shell/page-breadcrumbs';

export default async function NewFunctionCrumbs() {
  const t = await getTranslations('functions');

  return (
    <PageBreadcrumbs
      items={[{ label: t('mine.title'), href: '/mine/functions' }, { label: t('start') }]}
    />
  );
}
