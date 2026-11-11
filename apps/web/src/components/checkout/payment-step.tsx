'use client';

import { LockFill } from '@gravity-ui/icons';
import { buttonVariants, Form, Paragraph } from '@heroui/react';
import type { CheckoutView, PaymentConfirmation } from '@mela/contracts';
import { Problem } from '@mela/ui';
import {
  Elements,
  ExpressCheckoutElement,
  PaymentElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js';
import { loadStripe, type Stripe } from '@stripe/stripe-js';
import { useTheme } from 'next-themes';
import { useState } from 'react';

import { stripeAppearance } from '../../lib/stripe-appearance';

import { AcceptanceNote } from './acceptance-note';
import { PayButton } from './pay-button';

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
      <PayButton
        hasFailed={error !== null}
        isPaying={isPaying}
        isReady={Boolean(stripe)}
        total={total}
      />
      <Paragraph size="sm" className="flex items-center justify-center gap-1.5 text-muted">
        <LockFill aria-hidden className="size-3.5" />
        Paid securely through Stripe. We never see your card number.
      </Paragraph>
    </Form>
  );
}

type StripeConfirmation = Extract<PaymentConfirmation, { provider: 'STRIPE' }>;

export type PaymentStepProps = {
  confirmation: PaymentConfirmation;
  buyer: Buyer;
  returnUrl: string;
  total: string;
  onPaid: () => void;
};

/** All a submit handler needs from the form event, so no renderer's event type leaks in here. */
type Submission = { preventDefault: () => void };

/**
 * What tells one payment from the next, so the step starts again when a promo code replaces the
 * payment for a new price.
 */
export function confirmationKey(confirmation: PaymentConfirmation): string {
  switch (confirmation.provider) {
    case 'STRIPE':
      return confirmation.clientSecret;
    case 'KHALTI':
      return confirmation.url;
  }
}

/** Each provider confirms a payment its own way (decision 434). */
export function PaymentStep({ confirmation, ...form }: PaymentStepProps) {
  switch (confirmation.provider) {
    case 'STRIPE':
      return <StripePayment confirmation={confirmation} {...form} />;
    case 'KHALTI':
      return <KhaltiPayment total={form.total} url={confirmation.url} />;
  }
}

type KhaltiPaymentProps = { url: string; total: string };

/**
 * Khalti's own page, where the buyer pays with their wallet or a bank and from which Khalti sends
 * them back to this checkout (decision 436). A plain link, so it works before the page has loaded.
 */
function KhaltiPayment({ url, total }: KhaltiPaymentProps) {
  return (
    <div className="flex flex-col gap-4">
      <Paragraph size="sm">
        You’ll pay on Khalti’s own page, with your Khalti wallet or your bank, then come back here
        for your tickets.
      </Paragraph>
      <a className={buttonVariants({ fullWidth: true, size: 'lg' })} href={url}>
        Pay {total} with Khalti
      </a>
      <Paragraph size="sm" className="flex items-center justify-center gap-1.5 text-muted">
        <LockFill aria-hidden className="size-3.5" />
        Paid securely through Khalti. We never see your MPIN.
      </Paragraph>
    </div>
  );
}

type StripePaymentProps = Omit<PaymentStepProps, 'confirmation'> & {
  confirmation: StripeConfirmation;
};

/** Stripe's Payment Element, on the organiser's own account. */
function StripePayment({
  confirmation: { publishableKey, accountId, clientSecret },
  ...form
}: StripePaymentProps) {
  const { resolvedTheme } = useTheme();

  return (
    <Elements
      options={{ clientSecret, appearance: stripeAppearance(resolvedTheme !== 'light') }}
      stripe={stripeFor(publishableKey, accountId)}
    >
      <PaymentForm {...form} />
    </Elements>
  );
}
