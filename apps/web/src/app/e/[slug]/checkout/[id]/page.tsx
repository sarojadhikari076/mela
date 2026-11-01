import { Suspense } from 'react';

import { CheckoutFlow } from '../../../../../components/checkout-flow';

export const metadata = { title: 'Checkout · TicketPulse', robots: { index: false } };

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ slug: '__build-check__', id: '__build-check__' }];
}

/** Everything here belongs to one buyer, so it's only ever read in their browser. */
export default function CheckoutPage() {
  return (
    <main className="mx-auto w-full max-w-5xl p-4 lg:p-8">
      <Suspense fallback={null}>
        <CheckoutFlow />
      </Suspense>
    </main>
  );
}
