'use client';

import { LockFill } from '@gravity-ui/icons';
import { Paragraph, Separator } from '@heroui/react';
import type { CheckoutView, PaymentConfirmation } from '@mela/contracts';
import { Form, Problem } from '@mela/ui';
import {
  Elements,
  ExpressCheckoutElement,
  PaymentElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js';
import { loadStripe, type Stripe } from '@stripe/stripe-js';
import { useTranslations } from 'next-intl';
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
  problem?: string | null;
};

function PaymentForm({ buyer, returnUrl, total, onPaid, problem = null }: PaymentFormProps) {
  const t = useTranslations('checkout.pay');
  const failed = t('failed');
  const stripe = useStripe();
  const elements = useElements();
  const [error, setError] = useState<string | null>(null);
  const [isPaying, setIsPaying] = useState(false);
  // Stripe draws no button where the device has no wallet, so the "or" waits to be needed.
  const [hasExpress, setHasExpress] = useState(false);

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
      setError(failure.message ?? failed);
      setIsPaying(false);
      return;
    }

    onPaid();
  }

  async function payWithWallet() {
    const submitted = await elements?.submit();

    if (submitted?.error) {
      setError(submitted.error.message ?? failed);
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
      {/* Apple Pay and Google Pay first, as one tap, then the card form (decision 863). */}
      <ExpressCheckoutElement
        options={{ paymentMethods: EXPRESS_METHODS }}
        onAvailablePaymentMethodsChange={({ paymentMethods }) => {
          setHasExpress(paymentMethods !== undefined);
        }}
        onConfirm={() => void payWithWallet()}
      />
      {hasExpress && (
        <div className="flex items-center gap-3 text-sm text-muted">
          <Separator className="flex-1" />
          <span className="shrink-0">{t('orCard')}</span>
          <Separator className="flex-1" />
        </div>
      )}
      {/* Only ever in the buyer's browser, so details the buyer has typed aren't asked twice. */}
      <PaymentElement
        options={{
          defaultValues: {
            billingDetails: {
              name: `${buyer.firstName} ${buyer.lastName}`,
              email: buyer.email,
              phone: buyer.phone,
              // A buyer who gave no address (decision 599) leaves Stripe to ask for what a card needs.
              ...(buyer.addressLine1 !== '' && {
                address: {
                  line1: buyer.addressLine1,
                  line2: buyer.addressLine2,
                  city: buyer.city,
                  postal_code: buyer.postcode,
                  country: buyer.country,
                },
              }),
            },
          },
        }}
      />
      <AcceptanceNote />
      {(error ?? problem) && <Problem message={error ?? problem ?? ''} />}
      <PayButton
        hasFailed={error !== null}
        isPaying={isPaying}
        isReady={Boolean(stripe)}
        total={total}
      />
      <Paragraph size="sm" className="flex items-center justify-center gap-1.5 text-muted">
        <LockFill aria-hidden className="size-3.5" />
        {t('stripeSecure')}
      </Paragraph>
    </Form>
  );
}

type StripeConfirmation = Extract<PaymentConfirmation, { provider: 'STRIPE' }>;

export type PaymentStepProps = {
  confirmation: StripeConfirmation;
  buyer: Buyer;
  returnUrl: string;
  total: string;
  onPaid: () => void;
  /** Why the last try didn't work, from the checkout around this step, shown by the button. */
  problem?: string | null;
};

/** All a submit handler needs from the form event, so no renderer's event type leaks in here. */
type Submission = { preventDefault: () => void };

/**
 * Stripe's Payment Element, on the organiser's own account: the one payment taken in our own page
 * (decision 434). Nepal's wallets take theirs on their own pages, so the buyer chooses one in
 * `WalletChoice` and leaves (decision 437).
 */
export function PaymentStep({
  confirmation: { publishableKey, accountId, clientSecret },
  ...form
}: PaymentStepProps) {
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
