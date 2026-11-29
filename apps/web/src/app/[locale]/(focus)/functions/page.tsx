import { languageOf, storefrontPath } from '@mela/contracts';
import type { Route } from 'next';
import { redirect } from 'next/navigation';

/**
 * A family's functions are `/me`'s since ADR 0015: this address, which pages and texts have
 * carried, opens them there, in the same language.
 */
type DoorProps = { params: Promise<{ locale: string }> };

export default async function FunctionsRoute({ params }: DoorProps): Promise<never> {
  const { locale } = await params;

  redirect(storefrontPath(languageOf(locale), '/me/functions') as Route);
}
