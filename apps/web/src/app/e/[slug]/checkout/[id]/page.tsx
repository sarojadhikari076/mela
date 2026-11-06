import { Suspense } from 'react';

import { CheckoutFlow, CheckoutSkeleton } from '../../../../../components/checkout/checkout-flow';
import { getPublicEvent } from '../../../../../lib/public-events';

export const metadata = { title: 'Checkout · TicketPulse', robots: { index: false } };

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ slug: '__build-check__', id: '__build-check__' }];
}

const BUILD_CHECK_SLUG = '__build-check__';

export type CheckoutPageProps = { params: Promise<{ slug: string }> };

/**
 * Everything here belongs to one buyer, so it's only ever read in their browser. The organiser's
 * colour comes from the event in the address, which is already cached for the page the buyer
 * arrived from, so carrying their brand through checkout costs nothing.
 */
export default async function CheckoutPage({ params }: CheckoutPageProps) {
  const { slug } = await params;
  const event = slug === BUILD_CHECK_SLUG ? null : await getPublicEvent(slug);

  return (
    <div className="flex flex-1 flex-col" data-brand={event?.brandColor}>
      <Suspense fallback={<CheckoutSkeleton />}>
        <CheckoutFlow />
      </Suspense>
    </div>
  );
}
