import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { AccountPage } from '../../../../components/account/account-page';
import { PageShell } from '../../../../components/page-shell';
import { SmsCountriesFromClaims } from '../../../../components/sms-countries-from-claims';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account');

  return { title: t('metaTitle'), robots: { index: false } };
}

/** The buyer's account (decision 1046): the same page for everyone, filled in the browser. */
export default function AccountRoute() {
  return (
    <PageShell>
      <SmsCountriesFromClaims>
        <AccountPage />
      </SmsCountriesFromClaims>
    </PageShell>
  );
}
