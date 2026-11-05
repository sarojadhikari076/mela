'use client';

import { CircleCheck, CircleXmark } from '@gravity-ui/icons';
import { Button, buttonVariants, Spinner } from '@heroui/react';
import { checkoutsControllerConfirmPayment } from '@ticketpulse/api-client';
import { checkoutSchema, type CheckoutView } from '@ticketpulse/contracts';
import { formatPlural } from '@ticketpulse/i18n';
import { EmptyState } from '@ticketpulse/ui';
import type { Route } from 'next';
import Link from 'next/link';
import { useEffect, useState } from 'react';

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
  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 py-16">
      <EmptyState
        action={
          <Link className={buttonVariants()} href={`/e/${slug}` as Route}>
            Back to the event
          </Link>
        }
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
  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 py-16">
      <EmptyState
        action={
          <Button
            onPress={() => {
              globalThis.location.reload();
            }}
          >
            Try again
          </Button>
        }
        icon={CircleXmark}
        size="lg"
        title="We couldn't reach the server"
      >
        Your checkout may still be waiting for you. Try again in a moment.
      </EmptyState>
    </main>
  );
}

export type CheckoutConfirmedProps = { checkout: CheckoutView };

export function CheckoutConfirmed({ checkout }: CheckoutConfirmedProps) {
  const count = checkout.lines.reduce((sum, { quantity }) => sum + quantity, 0);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-8 px-4 py-10 sm:py-16">
      <div className="rise-in flex flex-col gap-4">
        <CircleCheck aria-hidden className="size-10 text-success" />
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl sm:text-4xl">You&apos;re going!</h1>
          <p className="text-pretty text-muted">
            We&apos;ve saved your {formatPlural(count, 'ticket')} and are emailing{' '}
            <span className="font-medium text-foreground">{checkout.email}</span>. Your order code
            is <span className="font-medium text-foreground">{checkout.orderCode}</span>.
          </p>
        </div>
        <Link
          className={buttonVariants({ size: 'lg', className: 'self-start' })}
          href={`/orders/${checkout.orderCode ?? ''}#${checkout.orderToken ?? ''}` as Route}
        >
          View your tickets
        </Link>
      </div>
      <OrderSummary checkout={checkout} />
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
  const [hasGivenUp, setHasGivenUp] = useState(false);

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
  }, [id, onDone, token]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center gap-4 px-4 py-20 text-center">
      {!hasGivenUp && <Spinner />}
      <h1 className="text-2xl normal-case">
        {hasGivenUp ? "We're still checking your payment" : 'Confirming your payment'}
      </h1>
      <p className="text-pretty text-muted">
        {hasGivenUp
          ? "If it went through, your tickets will be emailed to you. You won't be charged twice."
          : 'This usually takes a few seconds. Please keep this page open.'}
      </p>
    </main>
  );
}
