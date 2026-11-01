'use client';

import {
  AlertContent,
  AlertDescription,
  AlertIndicator,
  AlertRoot,
  Button,
  Spinner,
} from '@heroui/react';
import {
  Elements,
  ExpressCheckoutElement,
  PaymentElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js';
import { loadStripe, type Stripe } from '@stripe/stripe-js';
import type { CheckoutPayment } from '@ticketpulse/contracts';
import { useState } from 'react';

/** Shows nothing on a device without them, or until the domain is registered with Stripe. */
const EXPRESS_METHODS = {
  applePay: 'auto',
  googlePay: 'auto',
  amazonPay: 'never',
  klarna: 'never',
  link: 'never',
  paypal: 'never',
} as const;

const FAILED = "Your payment didn't go through. Try again, or use another card.";

/** Loaded once per connected account, because each organiser takes their own payments. */
const loaded = new Map<string, Promise<Stripe | null>>();

function stripeFor(publishableKey: string, stripeAccount: string) {
  const known = loaded.get(stripeAccount);

  if (known) {
    return known;
  }

  const stripe = loadStripe(publishableKey, { stripeAccount });

  loaded.set(stripeAccount, stripe);

  return stripe;
}

function PaymentForm({
  returnUrl,
  total,
  onPaid,
}: {
  returnUrl: string;
  total: string;
  onPaid: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [error, setError] = useState<string | null>(null);
  const [isPaying, setIsPaying] = useState(false);

  async function confirm() {
    if (!stripe || !elements) {
      return;
    }

    setError(null);
    setIsPaying(true);

    // Only redirects when the bank needs it. Either way, the server decides what happened.
    const { error: failure } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: returnUrl },
      redirect: 'if_required',
    });

    if (failure) {
      setError(failure.message ?? FAILED);
      setIsPaying(false);
      return;
    }

    onPaid();
  }

  async function payWithWallet() {
    const submitted = await elements?.submit();

    if (submitted?.error) {
      setError(submitted.error.message ?? FAILED);
      return;
    }

    await confirm();
  }

  function pay(event: { preventDefault: () => void }) {
    event.preventDefault();
    void confirm();
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={pay}>
      {error && (
        <AlertRoot status="danger">
          <AlertIndicator />
          <AlertContent>
            <AlertDescription>{error}</AlertDescription>
          </AlertContent>
        </AlertRoot>
      )}
      <ExpressCheckoutElement
        options={{ paymentMethods: EXPRESS_METHODS }}
        onConfirm={() => void payWithWallet()}
      />
      <PaymentElement />
      <Button isDisabled={!stripe} isPending={isPaying} type="submit">
        {({ isPending }) => (
          <>
            {isPending && <Spinner color="current" size="sm" />}
            Pay {total}
          </>
        )}
      </Button>
    </form>
  );
}

export function PaymentStep({
  payment: { publishableKey, stripeAccountId, clientSecret },
  returnUrl,
  total,
  onPaid,
}: {
  payment: CheckoutPayment;
  returnUrl: string;
  total: string;
  onPaid: () => void;
}) {
  if (!publishableKey || !stripeAccountId || !clientSecret) {
    return null;
  }

  return (
    <Elements
      options={{ clientSecret, appearance: { theme: 'night' } }}
      stripe={stripeFor(publishableKey, stripeAccountId)}
    >
      <PaymentForm returnUrl={returnUrl} total={total} onPaid={onPaid} />
    </Elements>
  );
}
