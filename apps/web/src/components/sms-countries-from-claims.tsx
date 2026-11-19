import { Suspense, type ReactNode } from 'react';

import { getClaims } from '../lib/capabilities';

import { SmsCountriesProvider } from './sms-countries';

export type SmsCountriesFromClaimsProps = { children: ReactNode };

async function ClaimedCountries({ children }: SmsCountriesFromClaimsProps) {
  const { smsCountries } = await getClaims();

  return <SmsCountriesProvider countries={smsCountries}>{children}</SmsCountriesProvider>;
}

/**
 * The countries this deployment may text a code to, for a form that offers email or a mobile.
 * The claims are read inside a boundary, so the page's shell is instant and never holds the
 * build's copy of them: until they stream in, the form shows as it does with no SMS, by email.
 */
export function SmsCountriesFromClaims({ children }: SmsCountriesFromClaimsProps) {
  return (
    <Suspense fallback={children}>
      <ClaimedCountries>{children}</ClaimedCountries>
    </Suspense>
  );
}
