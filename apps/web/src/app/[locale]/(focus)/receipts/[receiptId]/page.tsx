import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { FocusFooter, FocusHeader } from '../../../../../components/focus-chrome';
import { PageShell } from '../../../../../components/page-shell';
import { ReceiptView } from '../../../../../components/receipt-view';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('receipt');

  return { title: t('metaTitle'), robots: { index: false } };
}

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ receiptId: '__build-check__' }];
}

/**
 * A venue's receipt, as the family opens it from the SMS or WhatsApp link (doc 22, P1f; decision
 * 725). The key is in the link's fragment, so only the family's browser ever reads it.
 */
export default function ReceiptPage() {
  return (
    <>
      <FocusHeader />
      <PageShell>
        <Suspense fallback={null}>
          <ReceiptView />
        </Suspense>
      </PageShell>
      <FocusFooter />
    </>
  );
}
