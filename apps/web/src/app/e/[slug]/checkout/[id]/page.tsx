import { Suspense } from 'react';

import { CheckoutFlow, CheckoutSkeleton } from '../../../../../components/checkout/checkout-flow';

export const metadata = { title: 'Checkout · TicketPulse', robots: { index: false } };

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ slug: '__build-check__', id: '__build-check__' }];
}

/** Everything here belongs to one buyer, so it's only ever read in their browser. */
export default function CheckoutPage() {
  return (
    <Suspense fallback={<CheckoutSkeleton />}>
      <CheckoutFlow />
    </Suspense>
  );
}
