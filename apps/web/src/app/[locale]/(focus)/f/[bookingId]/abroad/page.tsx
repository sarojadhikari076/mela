import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { AbroadHostPage } from '../../../../../../components/abroad/host/abroad-host-page';
import { FamilyLoading } from '../../../../../../components/family/family-page';
import { FocusFooter, FocusHeader } from '../../../../../../components/focus-chrome';
import { PageShell } from '../../../../../../components/page-shell';
import { SmsCountriesFromClaims } from '../../../../../../components/sms-countries-from-claims';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('abroad.host');

  return { title: t('metaTitle'), robots: { index: false } };
}

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ bookingId: '__build-check__' }];
}

/** The host's page from abroad (doc 22, P2e): the stream, sagun and blessings to let through. */
export default function AbroadHostRoute() {
  return (
    <>
      <FocusHeader />
      <PageShell>
        <SmsCountriesFromClaims fallback={<FamilyLoading />}>
          <Suspense fallback={null}>
            <AbroadHostPage />
          </Suspense>
        </SmsCountriesFromClaims>
      </PageShell>
      <FocusFooter />
    </>
  );
}
