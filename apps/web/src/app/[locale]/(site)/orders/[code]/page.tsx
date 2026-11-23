import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import { OrderTicketsView } from '../../../../../components/order-tickets';
import { PageShell } from '../../../../../components/page-shell';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('tickets');

  return { title: t('metaTitle'), robots: { index: false } };
}

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ code: '__build-check__' }];
}

/** The link's token is in its fragment, so only the buyer's browser ever reads this order. */
export default function OrderPage() {
  return (
    <PageShell>
      <Suspense fallback={null}>
        <OrderTicketsView />
      </Suspense>
    </PageShell>
  );
}
