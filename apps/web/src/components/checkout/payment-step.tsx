'use client';

import { Lock, LockFill } from '@gravity-ui/icons';
import { Button, Form, Paragraph, Spinner } from '@heroui/react';
import {
  Elements,
  ExpressCheckoutElement,
  PaymentElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js';
import { loadStripe, type Stripe } from '@stripe/stripe-js';
import type { CheckoutPayment, CheckoutView } from '@ticketpulse/contracts';
import { Problem } from '@ticketpulse/ui';
import { useTheme } from 'next-themes';
import { useState } from 'react';

import { stripeAppearance } from '../../lib/stripe-appearance';

import { AcceptanceNote } from './acceptance-note';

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

type Buyer = Pick<
  CheckoutView,
  | 'firstName'
  | 'lastName'
  | 'email'
  | 'phone'
  | 'addressLine1'
  | 'addressLine2'
  | 'city'
  | 'postcode'
  | 'country'
>;

export type PaymentFormProps = {
  buyer: Buyer;
  returnUrl: string;
  total: string;
  onPaid: () => void;
};

function PaymentForm({ buyer, returnUrl, total, onPaid }: PaymentFormProps) {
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

  function pay(event: Submission) {
    event.preventDefault();
    void confirm();
  }

  return (
    <Form className="flex flex-col gap-4" onSubmit={pay}>
      {error && <Problem message={error} />}
      <ExpressCheckoutElement
        options={{ paymentMethods: EXPRESS_METHODS }}
        onConfirm={() => void payWithWallet()}
      />
      {/* Only ever in the buyer's browser, so details the buyer has typed aren't asked twice. */}
      <PaymentElement
        options={{
          defaultValues: {
            billingDetails: {
              name: `${buyer.firstName} ${buyer.lastName}`,
              email: buyer.email,
              phone: buyer.phone,
              address: {
                line1: buyer.addressLine1,
                line2: buyer.addressLine2,
                city: buyer.city,
                postal_code: buyer.postcode,
                country: buyer.country,
              },
            },
          },
        }}
      />
      <AcceptanceNote />
      <Button fullWidth isDisabled={!stripe} isPending={isPaying} size="lg" type="submit">
        {({ isPending }) => (
          <>
            {isPending ? <Spinner color="current" size="sm" /> : <Lock aria-hidden />}
            Pay {total}
          </>
        )}
      </Button>
      <Paragraph size="sm" className="flex items-center justify-center gap-1.5 text-muted">
        <LockFill aria-hidden className="size-3.5" />
        Paid securely through Stripe. We never see your card number.
      </Paragraph>
    </Form>
  );
}

export type PaymentStepProps = {
  payment: CheckoutPayment;
  buyer: Buyer;
  returnUrl: string;
  total: string;
  onPaid: () => void;
};

/** All a submit handler needs from the form event, so no renderer's event type leaks in here. */
type Submission = { preventDefault: () => void };

export function PaymentStep({
  payment: { publishableKey, stripeAccountId, clientSecret },
  buyer,
  returnUrl,
  total,
  onPaid,
}: PaymentStepProps) {
  const { resolvedTheme } = useTheme();

  if (!publishableKey || !stripeAccountId || !clientSecret) {
    return null;
  }

  return (
    <Elements
      options={{ clientSecret, appearance: stripeAppearance(resolvedTheme !== 'light') }}
      stripe={stripeFor(publishableKey, stripeAccountId)}
    >
      <PaymentForm buyer={buyer} returnUrl={returnUrl} total={total} onPaid={onPaid} />
    </Elements>
  );
}
