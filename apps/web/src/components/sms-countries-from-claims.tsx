import { connection } from 'next/server';
import { Suspense, type ReactNode } from 'react';

import { getClaims } from '../lib/capabilities';

import { SmsCountriesProvider } from './sms-countries';

export type SmsCountriesFromClaimsProps = { children: ReactNode };

async function ClaimedCountries({ children }: SmsCountriesFromClaimsProps) {
  // At request time, never in the prerender: a cached read finishes during the build, so without
  // this the build's copy of the claims (no SMS, when the build can't reach the API) is baked into
  // the page and served until it revalidates (decision 908).
  await connection();

  const { smsCountries } = await getClaims();

  return <SmsCountriesProvider countries={smsCountries}>{children}</SmsCountriesProvider>;
}

/**
 * The countries this deployment may text a code to, for a form that offers email or a mobile.
 * The claims are read inside a boundary at request time, so the page's shell is instant and never
 * holds the build's copy of them: until they stream in, the form shows as it does with no SMS, by
 * email.
 */
export function SmsCountriesFromClaims({ children }: SmsCountriesFromClaimsProps) {
  return (
    <Suspense fallback={children}>
      <ClaimedCountries>{children}</ClaimedCountries>
    </Suspense>
  );
}
