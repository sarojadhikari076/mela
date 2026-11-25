import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { FocusFooter, FocusHeader } from '../../../../../components/focus-chrome';
import { FunctionPage } from '../../../../../components/functions/function-page';
import { FunctionsLoading } from '../../../../../components/functions/functions-page';
import { PageShell } from '../../../../../components/page-shell';
import { SmsCountriesFromClaims } from '../../../../../components/sms-countries-from-claims';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('functions');

  return { title: t('metaTitle'), robots: { index: false } };
}

/** One function and its ceremonies, for its members (doc 24, ADR 0013). */
export default function FunctionRoute() {
  return (
    <>
      <FocusHeader />
      <PageShell>
        <SmsCountriesFromClaims fallback={<FunctionsLoading />}>
          <FunctionPage />
        </SmsCountriesFromClaims>
      </PageShell>
      <FocusFooter />
    </>
  );
}
