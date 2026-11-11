'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Button, Heading, Skeleton } from '@heroui/react';
import { checkoutsControllerCancel } from '@mela/api-client';
import type { CheckoutView, PaymentProviderId } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Problem, useFocusOnChange } from '@mela/ui';
import type { Route } from 'next';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { browserApi } from '../../lib/browser-api';

import { BuyerRecap } from './buyer-recap';
import {
  CheckoutClosed,
  CheckoutConfirmed,
  CheckoutUnreachable,
  ConfirmingPayment,
} from './checkout-states';
import { CheckoutSteps } from './checkout-steps';
import { DetailsForm } from './details-form';
import { HoldTimer } from './hold-timer';
import { OrderSummary } from './order-summary';
import { paymentReturn } from './payment-return';
import { PaymentStep } from './payment-step';
import { PromoField } from './promo-field';
import { useCheckout } from './use-checkout';
import { usePaymentStart } from './use-payment-start';
import { WalletChoice, WALLETS } from './wallet-choice';

/**
 * Coming back from a bank that refused, or from a wallet without paying (`paymentReturn`). The
 * poll's own timeout copy is right for what it is for — a slow bank or a late webhook on a payment
 * that did go through — so it says nothing about either. Guessing "declined" there is how somebody
 * gets charged twice.
 */
const RETURNED_UNPAID = {
  DECLINED:
    'Your bank didn’t approve that payment, and nothing has left your account. ' +
    'Check your details and try again, or use another card.',
  LEFT: 'You came back without paying, so nothing was taken. Pay again when you’re ready.',
} as const;

/** Nepal's wallets this checkout can be paid with, which the buyer chooses between (decision 437). */
function walletsFor({ paymentProviders, total }: CheckoutView): PaymentProviderId[] {
  return total.amountMinor > 0
    ? paymentProviders.filter((provider) => WALLETS.includes(provider))
    : [];
}

/** Shaped like the page, so nothing jumps when the buyer's checkout arrives. */
export function CheckoutSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading"
      className="mx-auto grid w-full max-w-site flex-1 gap-8 px-4 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_22rem]"
      role="status"
    >
      <div className="flex flex-col gap-6">
        <Skeleton className="h-6 w-64 rounded-md" />
        <Skeleton className="h-9 w-48 rounded-md" />
        <Skeleton className="h-72 w-full rounded-lg" />
      </div>
      <Skeleton className="hidden h-64 rounded-lg lg:block" />
    </main>
  );
}

export function CheckoutFlow() {
  const { slug, id } = useParams<{ slug: string; id: string }>();
  const returned = paymentReturn(useSearchParams());
  const router = useRouter();
  const { token, checkout, setCheckout, isMissing, isUnreachable, endHold } = useCheckout(id);
  const [step, setStep] = useState<'details' | 'payment'>('details');
  const payments = usePaymentStart({
    id,
    token,
    setCheckout,
    onForm: () => {
      setStep('payment');
    },
  });
  const { payment, refresh } = payments;
  const startPayment = payments.start;
  const [isPaying, setIsPaying] = useState(false);
  const heading = useFocusOnChange(step);

  const isAwaitingPayment = returned === 'AWAITING';
  // Derived rather than stored, so reloading the same address says the same thing, and it clears
  // itself once starting a fresh payment has given us a new one to confirm.
  const problem =
    payments.error ??
    ((returned === 'DECLINED' || returned === 'LEFT') && !payment
      ? RETURNED_UNPAID[returned]
      : null);

  if (token === null || isMissing) {
    return (
      <CheckoutClosed
        hint="Checkouts stay in the tab they started in, to keep your details private."
        slug={slug}
        title="This checkout can't be opened here"
      />
    );
  }

  if (isUnreachable) {
    return <CheckoutUnreachable />;
  }

  if (token === undefined || !checkout) {
    return <CheckoutSkeleton />;
  }

  if (checkout.status === 'COMPLETED' && checkout.orderCode) {
    return <CheckoutConfirmed checkout={checkout} />;
  }

  if (checkout.status === 'REFUNDED') {
    return (
      <CheckoutClosed
        hint="You've been refunded in full, and it should reach your account within a few days."
        slug={slug}
        title="Those tickets sold before your payment finished"
      />
    );
  }

  if (isPaying || (isAwaitingPayment && checkout.status === 'OPEN')) {
    return <ConfirmingPayment id={id} token={token} onDone={setCheckout} />;
  }

  if (checkout.status === 'EXPIRED') {
    return (
      <CheckoutClosed
        hint="Holds last a short time so tickets stay fair for everyone. You haven't been charged."
        slug={slug}
        title="Your hold has ended, and the tickets were released"
      />
    );
  }

  if (checkout.status !== 'OPEN') {
    return (
      <CheckoutClosed
        hint="Start again from the event to choose your tickets."
        slug={slug}
        title="This checkout has closed"
      />
    );
  }

  /**
   * The payment has been replaced for the new price, so the form needs the new one. A wallet has
   * nothing to replace until the buyer picks one.
   */
  async function changePromo(saved: CheckoutView) {
    setCheckout(saved);

    if (step === 'payment' && walletsFor(saved).length === 0) {
      await startPayment(saved);
    }
  }

  async function changeTickets() {
    if (token) {
      await checkoutsControllerCancel({
        client: browserApi,
        path: { id },
        headers: { 'x-checkout-token': token },
      }).catch(() => undefined);
    }

    router.push(`/e/${slug}` as Route);
  }

  const wallets = walletsFor(checkout);
  const confirmation = step === 'payment' ? payments.form : null;
  const isPaymentStep = confirmation !== null || (step === 'payment' && wallets.length > 0);

  return (
    <main className="mx-auto w-full max-w-site flex-1 px-4 py-6 sm:px-8 sm:py-8">
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CheckoutSteps current={isPaymentStep ? 'Payment' : 'Your details'} />
          <HoldTimer expiresAt={checkout.expiresAt} onEnd={endHold} />
        </div>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="flex min-w-0 flex-col gap-6 max-lg:order-2">
            <Heading
              level={1}
              ref={heading}
              className="text-2xl outline-none sm:text-3xl"
              tabIndex={-1}
            >
              {isPaymentStep ? 'Payment' : 'Your details'}
            </Heading>
            {problem && <Problem message={problem} />}
            {isPaymentStep ? (
              <>
                <BuyerRecap
                  checkout={checkout}
                  onEdit={() => {
                    setStep('details');
                  }}
                />
                {confirmation ? (
                  <PaymentStep
                    key={confirmation.clientSecret}
                    buyer={checkout}
                    confirmation={confirmation}
                    returnUrl={`${window.location.origin}/e/${slug}/checkout/${id}`}
                    total={formatMoney(checkout.total)}
                    onPaid={() => {
                      setIsPaying(true);
                    }}
                  />
                ) : (
                  <WalletChoice
                    total={formatMoney(checkout.total)}
                    wallets={wallets}
                    onChoose={(wallet) => startPayment(checkout, wallet)}
                  />
                )}
              </>
            ) : (
              <DetailsForm
                checkout={checkout}
                isFree={checkout.total.amountMinor === 0}
                token={token}
                onPromoRemoved={refresh}
                onSaved={async (saved) => {
                  setCheckout(saved);

                  if (walletsFor(saved).length > 0) {
                    setStep('payment');
                  } else {
                    await startPayment(saved);
                  }
                }}
              />
            )}
            <Button className="self-center" variant="ghost" onPress={() => void changeTickets()}>
              <ArrowLeft aria-hidden />
              Change tickets
            </Button>
          </div>
          <div className="flex flex-col gap-3 max-lg:order-1 lg:sticky lg:top-20 lg:self-start">
            <OrderSummary checkout={checkout} />
            <PromoField checkout={checkout} token={token} onChange={changePromo} />
          </div>
        </div>
      </div>
    </main>
  );
}
