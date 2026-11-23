import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { AbroadPageView } from '../../../../../components/abroad/abroad-page';
import { FamilyLoading } from '../../../../../components/family/family-page';
import { FocusFooter, FocusHeader } from '../../../../../components/focus-chrome';
import { PageShell } from '../../../../../components/page-shell';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('abroad.page');

  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ key: '__build-check__' }];
}

/**
 * A family's page from abroad (doc 22, P2e): for relatives who can't come, public to whoever has
 * its link, never listed or indexed.
 */
export default function AbroadRoute() {
  return (
    <>
      <FocusHeader />
      <PageShell>
        <Suspense fallback={<FamilyLoading />}>
          <AbroadPageView />
        </Suspense>
      </PageShell>
      <FocusFooter />
    </>
  );
}
