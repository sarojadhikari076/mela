import { Suspense } from 'react';

import { OrderTicketsView } from '../../../components/order-tickets';

export const metadata = { title: 'Your tickets · TicketPulse', robots: { index: false } };

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ code: '__build-check__' }];
}

/** The link's token is in its fragment, so only the buyer's browser ever reads this order. */
export default function OrderPage() {
  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 py-6 sm:py-10">
      <Suspense fallback={null}>
        <OrderTicketsView />
      </Suspense>
    </main>
  );
}
