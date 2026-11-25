import { getTranslations } from 'next-intl/server';

import { PageBreadcrumbs } from '../../../../../shared/shell/page-breadcrumbs';

export default async function FunctionsCrumbs() {
  const t = await getTranslations('functions.mine');

  return <PageBreadcrumbs items={[{ label: t('title') }]} />;
}
