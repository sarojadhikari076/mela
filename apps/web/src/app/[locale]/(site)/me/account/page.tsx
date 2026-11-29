import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { AccountPage } from '../../../../../components/account/account-page';
import { SmsCountriesFromClaims } from '../../../../../components/sms-countries-from-claims';

/** Filled in the browser once `/me`'s layout has read the session: it blocks, never instant. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('me.nav');

  return { title: t('account') };
}

/** The account's name, its emails and mobiles, its data, and signing out (decision 1046). */
export default function MeAccountPage() {
  return (
    <SmsCountriesFromClaims>
      <AccountPage />
    </SmsCountriesFromClaims>
  );
}
