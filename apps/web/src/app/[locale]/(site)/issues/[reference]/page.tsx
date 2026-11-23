import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { FollowIssue } from '../../../../../components/issues/follow-issue';
import { PageShell } from '../../../../../components/page-shell';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('issues.follow');

  return {
    title: t('metaTitle'),
    robots: { index: false },
    // The link's fragment is the reporter's key, so it must never leave in a Referer.
    referrer: 'no-referrer',
  };
}

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ reference: '__build-check__' }];
}

/** The link's token is in its fragment, so only the reporter's browser ever reads this report. */
export default function FollowIssuePage() {
  return (
    <PageShell width="reading">
      <Suspense fallback={null}>
        <FollowIssue />
      </Suspense>
    </PageShell>
  );
}
