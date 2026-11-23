import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { FamilyLoading } from '../../../../../../components/family/family-page';
import { FocusFooter, FocusHeader } from '../../../../../../components/focus-chrome';
import { GiftTablePage } from '../../../../../../components/gifts/gift-table-page';
import { PageShell } from '../../../../../../components/page-shell';
import { SmsCountriesFromClaims } from '../../../../../../components/sms-countries-from-claims';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('gifts.table');

  return { title: t('metaTitle'), robots: { index: false } };
}

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ bookingId: '__build-check__' }];
}

/**
 * The gift table (doc 22, P2d): where a family's trusted writer records each household's sagun as
 * it is handed over, on their own phone, with or without signal.
 */
export default function GiftTableRoute() {
  return (
    <>
      <FocusHeader />
      <PageShell>
        <SmsCountriesFromClaims fallback={<FamilyLoading />}>
          <Suspense fallback={null}>
            <GiftTablePage />
          </Suspense>
        </SmsCountriesFromClaims>
      </PageShell>
      <FocusFooter />
    </>
  );
}
