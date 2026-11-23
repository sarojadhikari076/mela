import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { FamilyLoading } from '../../../../../../components/family/family-page';
import { FocusFooter, FocusHeader } from '../../../../../../components/focus-chrome';
import { LedgerPage } from '../../../../../../components/gifts/ledger-page';
import { PageShell } from '../../../../../../components/page-shell';
import { SmsCountriesFromClaims } from '../../../../../../components/sms-countries-from-claims';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('gifts.ledger');

  return { title: t('metaTitle'), robots: { index: false } };
}

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ bookingId: '__build-check__' }];
}

/** The family's sagun ledger (doc 22, P2d; moment 5), which the venue never sees (rule 4). */
export default function LedgerRoute() {
  return (
    <>
      <FocusHeader />
      <PageShell>
        <SmsCountriesFromClaims fallback={<FamilyLoading />}>
          <Suspense fallback={null}>
            <LedgerPage />
          </Suspense>
        </SmsCountriesFromClaims>
      </PageShell>
      <FocusFooter />
    </>
  );
}
