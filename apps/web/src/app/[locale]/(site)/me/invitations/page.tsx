import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { InvitationsPage } from '../../../../../components/me/invitations/invitations-page';

/** Filled in the browser once `/me`'s layout has read the session: it blocks, never instant. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('me.nav');

  return { title: t('invitations') };
}

/** The functions others invited the account to (ADR 0015). */
export default function MeInvitationsPage() {
  return <InvitationsPage />;
}
