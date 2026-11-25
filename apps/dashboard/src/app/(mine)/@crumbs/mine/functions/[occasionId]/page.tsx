import { getTranslations } from 'next-intl/server';

import { getFunction } from '../../../../../../lib/server/functions';
import { PageBreadcrumbs } from '../../../../../../shared/shell/page-breadcrumbs';

export type FunctionCrumbsProps = { params: Promise<{ occasionId: string }> };

/** "Functions › Ram's bratabandha", the function read once with its layout. */
export default async function FunctionCrumbs({ params }: FunctionCrumbsProps) {
  const { occasionId } = await params;
  const [occasion, t] = await Promise.all([
    getFunction(occasionId).catch(() => null),
    getTranslations('functions'),
  ]);

  return (
    <PageBreadcrumbs
      items={[
        { label: t('mine.title'), href: '/mine/functions' },
        ...(occasion ? [{ label: occasion.title || t(`kind.${occasion.kind}`) }] : []),
      ]}
    />
  );
}
