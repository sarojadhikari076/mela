import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { FamilyLoading, FamilyBookingPage } from '../../../../../components/family/family-page';
import { FocusFooter, FocusHeader } from '../../../../../components/focus-chrome';
import { PageShell } from '../../../../../components/page-shell';
import { SmsCountriesFromClaims } from '../../../../../components/sms-countries-from-claims';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('family');

  return { title: t('metaTitle'), robots: { index: false } };
}

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ bookingId: '__build-check__' }];
}

/**
 * A palace family's own page for their booking (doc 22, P2a), from the link the venue shares in
 * Viber or WhatsApp. It opens with a code texted to the host's or a delegate's mobile, never with
 * the link alone.
 */
export default function FamilyBookingRoute() {
  return (
    <>
      <FocusHeader />
      <PageShell>
        <SmsCountriesFromClaims fallback={<FamilyLoading />}>
          <Suspense fallback={null}>
            <FamilyBookingPage />
          </Suspense>
        </SmsCountriesFromClaims>
      </PageShell>
      <FocusFooter />
    </>
  );
}
