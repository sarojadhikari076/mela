import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { SignIn } from '../../../../components/account/sign-in';
import { SmsCountriesFromClaims } from '../../../../components/sms-countries-from-claims';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account');

  return { title: t('signInMetaTitle'), robots: { index: false } };
}

/** Signing in to the storefront (decision 1046): the same page for everyone, filled in the browser. */
export default function SignInPage() {
  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 py-6 sm:py-10">
      <SmsCountriesFromClaims>
        {/* The address to return to is read in the browser, so the page itself stays cached. */}
        <Suspense>
          <SignIn />
        </Suspense>
      </SmsCountriesFromClaims>
    </main>
  );
}
