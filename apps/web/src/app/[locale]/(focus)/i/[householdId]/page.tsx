import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { FocusFooter, FocusHeader } from '../../../../../components/focus-chrome';
import { HouseholdInvitationView } from '../../../../../components/household-invitation';
import { PageShell } from '../../../../../components/page-shell';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('invitation');

  return { title: t('metaTitle'), robots: { index: false } };
}

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ householdId: '__build-check__' }];
}

/**
 * A household's invitation to a family's function (doc 22, P2b), from the link the family sent.
 * The key is in the link's fragment, so only the household's browser ever reads it.
 */
export default function HouseholdInvitationPage() {
  return (
    <>
      <FocusHeader />
      <PageShell>
        <Suspense fallback={null}>
          <HouseholdInvitationView />
        </Suspense>
      </PageShell>
      <FocusFooter />
    </>
  );
}
