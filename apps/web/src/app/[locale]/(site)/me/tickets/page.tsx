import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { MyTickets } from '../../../../../components/me/tickets/my-tickets';

/** Filled in the browser once `/me`'s layout has read the session: it blocks, never instant. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('me.nav');

  return { title: t('tickets') };
}

/** Every order on the account's proved emails and mobiles (decision 1033). */
export default function MeTicketsPage() {
  return <MyTickets />;
}
