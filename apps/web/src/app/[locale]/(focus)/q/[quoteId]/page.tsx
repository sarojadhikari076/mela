import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { BookingQuoteView } from '../../../../../components/booking-quote';
import { FocusFooter, FocusHeader } from '../../../../../components/focus-chrome';
import { PageShell } from '../../../../../components/page-shell';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('quote');

  return { title: t('metaTitle'), robots: { index: false } };
}

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ quoteId: '__build-check__' }];
}

/** A palace's quote for a family (doc 22, P1e). The token is in the link's fragment. */
export default function QuotePage() {
  return (
    <>
      <FocusHeader />
      <PageShell>
        <Suspense fallback={null}>
          <BookingQuoteView />
        </Suspense>
      </PageShell>
      <FocusFooter />
    </>
  );
}
