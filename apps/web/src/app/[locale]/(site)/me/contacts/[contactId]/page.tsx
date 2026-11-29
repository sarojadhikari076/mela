import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { ContactPage } from '../../../../../../components/me/contacts/contact-view';

/** Filled in the browser once `/me`'s layout has read the session: it blocks, never instant. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('me.nav');

  return { title: t('contacts') };
}

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ contactId: '__build-check__' }];
}

/** One contact and the functions it was invited to (decision 1126). */
export default function MeContactPage() {
  return <ContactPage />;
}
