import type { Route } from 'next';
import { redirect } from 'next/navigation';

import { mineUrl } from '../../../../../lib/site';

type FunctionRouteProps = { params: Promise<{ locale: string; occasionId: string }> };

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ occasionId: '__build-check__' }];
}

/**
 * One function, now its console in Mine (decision 1125).
 */
export default async function FunctionRoute({ params }: FunctionRouteProps): Promise<never> {
  const { locale, occasionId } = await params;

  redirect(mineUrl(`/mine/functions/${encodeURIComponent(occasionId)}`, locale) as Route);
}
