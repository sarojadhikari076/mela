'use client';

import { Skeleton } from '@heroui/react';
import { useTranslations } from 'next-intl';

/**
 * A family page's placeholder while it loads, and while the countries Mela texts stream in. The
 * booking's own page moved into the dashboard's Mine with Phase A's A3 (decision 1125); the sagun
 * book, the gift table and the page from abroad stay here until A6.
 */
export function FamilyLoading() {
  const t = useTranslations('family');

  return <Skeleton aria-label={t('loading')} className="h-96 w-full rounded-2xl" />;
}
