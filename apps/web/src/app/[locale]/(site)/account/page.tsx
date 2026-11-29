import { storefrontPath, languageOf } from '@mela/contracts';
import type { Route } from 'next';
import { redirect } from 'next/navigation';

type DoorProps = { params: Promise<{ locale: string }> };

/** The account's own page is in `/me` since ADR 0015; this address, in emails and links, goes there. */
export default async function AccountRoute({ params }: DoorProps): Promise<never> {
  const { locale } = await params;

  redirect(storefrontPath(languageOf(locale), '/me/account') as Route);
}
