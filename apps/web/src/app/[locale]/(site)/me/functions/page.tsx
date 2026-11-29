import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { FunctionsList } from '../../../../../components/me/functions/functions-list';

/** Filled in the browser once `/me`'s layout has read the session: it blocks, never instant. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('me.nav');

  return { title: t('functions') };
}

/** The account's functions by state; its tab and search are read in the browser. */
export default function MeFunctionsPage() {
  return (
    <Suspense>
      <FunctionsList />
    </Suspense>
  );
}
