import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { FocusFooter, FocusHeader } from '../../../../components/focus-chrome';
import { FunctionsLoading, FunctionsPage } from '../../../../components/functions/functions-page';
import { PageShell } from '../../../../components/page-shell';
import { SmsCountriesFromClaims } from '../../../../components/sms-countries-from-claims';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions');

  return { title: t('metaTitle'), robots: { index: false } };
}

/** Every function a family's proved number belongs to (doc 24, K1.1). */
export default function FunctionsRoute() {
  return (
    <>
      <FocusHeader />
      <PageShell>
        <SmsCountriesFromClaims fallback={<FunctionsLoading />}>
          <FunctionsPage />
        </SmsCountriesFromClaims>
      </PageShell>
      <FocusFooter />
    </>
  );
}
