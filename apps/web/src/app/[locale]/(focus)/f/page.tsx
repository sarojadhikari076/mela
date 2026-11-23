import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { FamilyLoading, FamilyBookingsPage } from '../../../../components/family/family-page';
import { FocusFooter, FocusHeader } from '../../../../components/focus-chrome';
import { PageShell } from '../../../../components/page-shell';
import { SmsCountriesFromClaims } from '../../../../components/sms-countries-from-claims';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('family');

  return { title: t('listMetaTitle'), robots: { index: false } };
}

/** Every function a family's proved number reaches, at any venue (doc 22, P2a). */
export default function FamilyBookingsRoute() {
  return (
    <>
      <FocusHeader />
      <PageShell>
        <SmsCountriesFromClaims fallback={<FamilyLoading />}>
          <FamilyBookingsPage />
        </SmsCountriesFromClaims>
      </PageShell>
      <FocusFooter />
    </>
  );
}
