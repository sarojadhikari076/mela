import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { HallScreenView } from '../../../../../../components/abroad/hall-screen';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('abroad.screen');

  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ key: '__build-check__' }];
}

/** The hall's screen (doc 22, P2e; moment 6): full screen on the TV, no chrome. */
export default function HallScreenRoute() {
  return (
    <Suspense fallback={null}>
      <HallScreenView />
    </Suspense>
  );
}
