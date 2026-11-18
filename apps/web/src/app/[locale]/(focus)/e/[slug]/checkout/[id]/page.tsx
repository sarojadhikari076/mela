import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';

import {
  CheckoutFlow,
  CheckoutSkeleton,
} from '../../../../../../../components/checkout/checkout-flow';
import { FocusFooter, FocusHeader } from '../../../../../../../components/focus-chrome';
import { getPublicEvent } from '../../../../../../../lib/public-events';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('checkout');

  return { title: t('metaTitle'), robots: { index: false } };
}

/** Cache Components needs one path to check the route against at build time. */
export function generateStaticParams() {
  return [{ slug: '__build-check__', id: '__build-check__' }];
}

const BUILD_CHECK_SLUG = '__build-check__';

export type CheckoutPageProps = { params: Promise<{ slug: string }> };

/**
 * The checkout itself, once the address has been read and the organiser's colour fetched with it.
 *
 * It is a component of its own, and not the page, so that neither the address nor the fetch is
 * awaited while the route's shell is being rendered. Awaiting them there would make the shell
 * depend on the URL and on uncached data, which Next.js reports as an insight: the route cannot be
 * prerendered and a navigation to it cannot be instant, so the buyer waits on the server for a
 * frame that could have been sent at once.
 */
async function BrandedCheckout({ params }: CheckoutPageProps) {
  const { slug } = await params;
  const event = slug === BUILD_CHECK_SLUG ? null : await getPublicEvent(slug);

  return (
    <>
      <FocusHeader help={`/e/${slug}/help`} home={`/e/${slug}`} />
      <div className="flex flex-1 flex-col" data-brand={event?.brandColor}>
        <CheckoutFlow organiser={event?.organiserName ?? null} />
      </div>
      <FocusFooter organiser={event?.organiserName} />
    </>
  );
}

/**
 * Everything here belongs to one buyer, so it's only ever read in their browser. The organiser's
 * colour comes from the event in the address, which is already cached for the page the buyer
 * arrived from, so carrying their brand through checkout costs nothing.
 *
 * The page awaits nothing: the promise is handed on unopened, so the shell is static and the
 * skeleton — which is shaped like the page — is what the buyer sees first either way. The same
 * boundary is what `CheckoutFlow` needs for `useSearchParams`.
 */
export default function CheckoutPage({ params }: CheckoutPageProps) {
  return (
    <Suspense
      fallback={
        <>
          <FocusHeader />
          <CheckoutSkeleton />
        </>
      }
    >
      <BrandedCheckout params={params} />
    </Suspense>
  );
}
