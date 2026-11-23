'use client';

import { CircleCheck, CircleXmark } from '@gravity-ui/icons';
import { Button, buttonVariants, Heading, Paragraph, Spinner } from '@heroui/react';
import { checkoutsControllerConfirmPayment } from '@mela/api-client';
import { checkoutSchema, type CheckoutView } from '@mela/contracts';
import { Announce, EmptyState } from '@mela/ui';
import { TicketFall } from '@mela/ui/ticket-fall';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';

import { Link } from '../../i18n/navigation';
import { browserApi } from '../../lib/browser-api';

import { OrderSummary } from './order-summary';

const CONFIRM_EVERY_MS = 2_000;
const CONFIRM_ATTEMPTS = 15;

export type CheckoutClosedProps = {
  slug: string;
  title: string;
  hint: string;
};

/** A checkout that can't go on, and the way back to the event. */
export function CheckoutClosed({ slug, title, hint }: CheckoutClosedProps) {
  const t = useTranslations('checkout.states');

  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 py-16">
      {/* The page's only heading: nothing above it, and the site footer's are all `h2`. */}
      <EmptyState
        action={
          <Link className={buttonVariants()} href={`/e/${slug}`}>
            {t('backToEvent')}
          </Link>
        }
        headingLevel="h1"
        icon={CircleXmark}
        size="lg"
        title={title}
      >
        {hint}
      </EmptyState>
    </main>
  );
}

/**
 * The server couldn't be answered for, so nothing is known about this checkout. It says so and
 * offers a retry, rather than sending the buyer back to the event as a broken link would: their
 * tickets may well still be held, and starting again would cost them the hold they have.
 */
export function CheckoutUnreachable() {
  const t = useTranslations('checkout.states');

  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 py-16">
      <EmptyState
        action={
          <Button
            onPress={() => {
              globalThis.location.reload();
            }}
          >
            {t('retry')}
          </Button>
        }
        headingLevel="h1"
        icon={CircleXmark}
        size="lg"
        title={t('unreachableTitle')}
      >
        {t('unreachableBody')}
      </EmptyState>
    </main>
  );
}

export type CheckoutConfirmedProps = { checkout: CheckoutView };

export function CheckoutConfirmed({ checkout }: CheckoutConfirmedProps) {
  const t = useTranslations('checkout.states');
  const count = checkout.lines.reduce((sum, { quantity }) => sum + quantity, 0);

  return (
    <main className="relative flex min-h-[70svh] flex-1 flex-col overflow-hidden">
      {/*
        The one celebration in the product (doc 14, decision 320): a burst of ticket stubs, the
        size of the order, settling into a drift along the bottom of the page. It is behind the
        words and never part of them — everything that says the purchase worked is below, and is
        all that reaches a screen reader or anyone who asked for less movement.
      */}
      <TicketFall seed={checkout.orderCode ?? ''} tickets={count} />
      {/* A pool of the page's own colour, so the words sit on the page and not in the confetti. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_42rem_34rem_at_50%_36%,var(--background)_32%,transparent_76%)]"
      />
      <div className="relative mx-auto flex w-full max-w-xl flex-col gap-8 px-4 py-10 sm:py-16">
        <div className="rise-in flex flex-col gap-4">
          <CircleCheck aria-hidden className="size-10 text-success" />
          <div className="flex flex-col gap-2">
            <Heading level={1} className="text-3xl sm:text-4xl">
              {t('goingTitle')}
            </Heading>
            <Paragraph className="text-pretty text-muted">
              {t.rich('goingBody', {
                count,
                email: checkout.email,
                code: checkout.orderCode ?? '',
                strong: (chunks) => <span className="font-medium text-foreground">{chunks}</span>,
              })}
            </Paragraph>
          </div>
          <Link
            className={buttonVariants({ size: 'lg', className: 'self-start' })}
            href={`/orders/${checkout.orderCode ?? ''}#${checkout.orderToken ?? ''}`}
          >
            {t('viewTickets')}
          </Link>
        </div>
        <OrderSummary checkout={checkout} />
      </div>
    </main>
  );
}

export type ConfirmingPaymentProps = {
  id: string;
  token: string;
  onDone: (checkout: CheckoutView) => void;
};

/**
 * Stripe's redirect proves nothing, so this asks the API, which asks Stripe. A slow bank or a late
 * webhook is normal, so it waits before saying anything has gone wrong.
 */
export function ConfirmingPayment({ id, token, onDone }: ConfirmingPaymentProps) {
  const t = useTranslations('checkout.states');
  const [hasGivenUp, setHasGivenUp] = useState(false);
  // Each round asks the API afresh; Check again starts another (decision 1063).
  const [round, setRound] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);

  // The pay button that was pressed has gone, so the reader starts on what is happening now.
  useEffect(() => {
    heading.current?.focus();
  }, []);

  useEffect(() => {
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;

      if (attempts > CONFIRM_ATTEMPTS) {
        clearInterval(timer);
        setHasGivenUp(true);
        return;
      }

      void checkoutsControllerConfirmPayment({
        client: browserApi,
        path: { id },
        headers: { 'x-checkout-token': token },
      })
        .then(({ data }) => {
          if (data && data.status !== 'OPEN') {
            clearInterval(timer);
            onDone(checkoutSchema.parse(data));
          }
        })
        .catch(() => undefined);
    }, CONFIRM_EVERY_MS);

    return () => {
      clearInterval(timer);
    };
  }, [id, onDone, token, round]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-4 px-4 py-20 text-center">
      {!hasGivenUp && <Spinner />}
      <Heading ref={heading} level={1} className="text-2xl normal-case outline-none" tabIndex={-1}>
        {hasGivenUp ? t('stillCheckingTitle') : t('confirming')}
      </Heading>
      <Paragraph className="text-pretty text-muted">
        {hasGivenUp ? t('stillChecking') : t('keepOpen')}
      </Paragraph>
      {/* A buyer who may have paid is never left with nothing to do (decision 1063). */}
      {hasGivenUp && (
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
          <Button
            onPress={() => {
              setHasGivenUp(false);
              setRound((current) => current + 1);
            }}
          >
            {t('checkAgain')}
          </Button>
          <Link className={buttonVariants({ variant: 'secondary' })} href="/find-tickets">
            {t('findTickets')}
          </Link>
        </div>
      )}
      {/* Mounted from the start, so the change of news is spoken when it comes. */}
      <Announce
        message={hasGivenUp ? t('stillCheckingMessage', { detail: t('stillChecking') }) : ''}
      />
    </main>
  );
}
