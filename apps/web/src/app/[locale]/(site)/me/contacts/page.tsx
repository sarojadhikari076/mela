import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { ContactsList } from '../../../../../components/me/contacts/contacts-list';

/** Filled in the browser once `/me`'s layout has read the session: it blocks, never instant. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('me.nav');

  return { title: t('contacts') };
}

/** The households the account keeps to invite; its search and tag are read in the browser. */
export default function MeContactsPage() {
  return (
    <Suspense>
      <ContactsList />
    </Suspense>
  );
}
