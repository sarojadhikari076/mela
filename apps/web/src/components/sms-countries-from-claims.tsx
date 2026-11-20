import { connection } from 'next/server';
import { Suspense, type ReactNode } from 'react';

import { getClaims } from '../lib/capabilities';

import { SmsCountriesProvider } from './sms-countries';

export type SmsCountriesFromClaimsProps = {
  children: ReactNode;
  /**
   * What shows until the claims arrive: by default the form as it is with no SMS, by email. A page
   * that is SMS alone, such as a family's (decision 922), shows a placeholder rather than say
   * codes can't be sent for the moment it takes.
   */
  fallback?: ReactNode;
};

async function ClaimedCountries({ children }: Pick<SmsCountriesFromClaimsProps, 'children'>) {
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
export function SmsCountriesFromClaims({
  children,
  fallback = children,
}: SmsCountriesFromClaimsProps) {
  return (
    <Suspense fallback={fallback}>
      <ClaimedCountries>{children}</ClaimedCountries>
    </Suspense>
  );
}
