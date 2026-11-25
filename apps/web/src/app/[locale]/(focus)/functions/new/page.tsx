import type { Route } from 'next';
import { redirect } from 'next/navigation';

import { mineUrl } from '../../../../../lib/site';

/**
 * Starting a function, now in Mine (decision 1125).
 */
type DoorProps = { params: Promise<{ locale: string }> };

export default async function StartFunctionRoute({ params }: DoorProps): Promise<never> {
  const { locale } = await params;

  redirect(mineUrl('/mine/functions/new', locale) as Route);
}
