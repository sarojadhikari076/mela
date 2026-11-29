import { languageOf, storefrontPath } from '@mela/contracts';
import type { Route } from 'next';
import { redirect } from 'next/navigation';

type FunctionRouteProps = { params: Promise<{ locale: string; occasionId: string }> };

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ occasionId: '__build-check__' }];
}

/** One function, its console in `/me` since ADR 0015. */
export default async function FunctionRoute({ params }: FunctionRouteProps): Promise<never> {
  const { locale, occasionId } = await params;

  redirect(
    storefrontPath(languageOf(locale), `/me/functions/${encodeURIComponent(occasionId)}`) as Route,
  );
}
