import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { SignIn } from '../../../../components/account/sign-in';
import { PageShell } from '../../../../components/page-shell';
import { SmsCountriesFromClaims } from '../../../../components/sms-countries-from-claims';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account');

  return { title: t('signInMetaTitle'), robots: { index: false } };
}

/** Signing in to the storefront (decision 1046): the same page for everyone, filled in the browser. */
export default function SignInPage() {
  return (
    <PageShell>
      <SmsCountriesFromClaims>
        {/* The address to return to is read in the browser, so the page itself stays cached. */}
        <Suspense>
          <SignIn />
        </Suspense>
      </SmsCountriesFromClaims>
    </PageShell>
  );
}
