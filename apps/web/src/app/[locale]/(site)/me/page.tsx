import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { MeHome } from '../../../../components/me/home/me-home';

/** Filled in the browser once `/me`'s layout has read the session: it blocks, never instant. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('me.nav');

  return { title: t('home') };
}

/** What is next, and the ways to start (ADR 0015). */
export default function MeHomePage() {
  return <MeHome />;
}
