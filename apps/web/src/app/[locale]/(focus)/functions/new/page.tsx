import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { FocusFooter, FocusHeader } from '../../../../../components/focus-chrome';
import { StartFunctionPage } from '../../../../../components/functions/function-start';
import { FunctionsLoading } from '../../../../../components/functions/functions-page';
import { PageShell } from '../../../../../components/page-shell';
import { SmsCountriesFromClaims } from '../../../../../components/sms-countries-from-claims';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions');

  return { title: t('newMetaTitle'), robots: { index: false } };
}

/** Starting a function: the kind, the day, where and how big (doc 24, K1.1). */
export default function StartFunctionRoute() {
  return (
    <>
      <FocusHeader />
      <PageShell>
        <SmsCountriesFromClaims fallback={<FunctionsLoading />}>
          <StartFunctionPage />
        </SmsCountriesFromClaims>
      </PageShell>
      <FocusFooter />
    </>
  );
}
