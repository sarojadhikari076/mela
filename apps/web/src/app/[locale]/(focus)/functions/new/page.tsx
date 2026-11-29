import { languageOf, storefrontPath } from '@mela/contracts';
import type { Route } from 'next';
import { redirect } from 'next/navigation';

/** Starting a function, in `/me` since ADR 0015. */
type DoorProps = { params: Promise<{ locale: string }> };

export default async function StartFunctionRoute({ params }: DoorProps): Promise<never> {
  const { locale } = await params;

  redirect(storefrontPath(languageOf(locale), '/me/functions/new') as Route);
}
