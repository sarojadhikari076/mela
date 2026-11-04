import type { Metadata } from 'next';
import { Suspense } from 'react';

import { FollowIssue } from '../../../components/issues/follow-issue';

export const metadata: Metadata = {
  title: 'Your report · TicketPulse',
  robots: { index: false },
  // The link's fragment is the reporter's key, so it must never leave in a Referer.
  referrer: 'no-referrer',
};

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ reference: '__build-check__' }];
}

/** The link's token is in its fragment, so only the reporter's browser ever reads this report. */
export default function FollowIssuePage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:py-10">
      <Suspense fallback={null}>
        <FollowIssue />
      </Suspense>
    </main>
  );
}
