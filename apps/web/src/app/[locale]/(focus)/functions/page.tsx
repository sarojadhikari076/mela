import type { Route } from 'next';
import { redirect } from 'next/navigation';

import { mineUrl } from '../../../../lib/site';

/**
 * A family's functions live in the dashboard's Mine since Phase A's A3 (ADR 0014, decision 1125):
 * this address, which pages and texts have carried, opens them there.
 */
type DoorProps = { params: Promise<{ locale: string }> };

export default async function FunctionsRoute({ params }: DoorProps): Promise<never> {
  const { locale } = await params;

  redirect(mineUrl('/mine/functions', locale) as Route);
}
