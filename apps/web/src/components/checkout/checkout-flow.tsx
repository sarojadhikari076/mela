'use client';

import { ArrowLeft } from '@gravity-ui/icons';
import { Button, Heading, Skeleton } from '@heroui/react';
import { checkoutsControllerCancel } from '@mela/api-client';
import { paymentReturn } from '@mela/buyer-core';
import type { CheckoutView, PaymentProviderId } from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { useFocusOnChange } from '@mela/ui';
import { useParams, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';

import { getPathname, useRouter } from '../../i18n/navigation';
import { browserApi } from '../../lib/browser-api';
import { FocusSlot } from '../focus-slot';

import { BuyerRecap } from './buyer-recap';
import {
  CheckoutClosed,
  CheckoutConfirmed,
  CheckoutUnreachable,
  ConfirmingPayment,
} from './checkout-states';
import { CheckoutSteps } from './checkout-steps';
import { DetailsForm } from './details-form';
import { HoldEnded, savedLinesFor } from './hold-ended';
import { HoldTimer } from './hold-timer';
import { OrderSummary } from './order-summary';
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
const RETURNED_UNPAID = { DECLINED: 'declined', LEFT: 'left' } as const;

/** Nepal's wallets this checkout can be paid with, which the buyer chooses between (decision 437). */
function walletsFor({ paymentProviders, total }: CheckoutView): PaymentProviderId[] {
  return total.amountMinor > 0
    ? paymentProviders.filter((provider) => WALLETS.includes(provider))
    : [];
}

/** Shaped like the page, so nothing jumps when the buyer's checkout arrives. */
export function CheckoutSkeleton() {
  const t = useTranslations('checkout');

  return (
    <main
      aria-busy="true"
      aria-label={t('loading')}
      className="mx-auto grid w-full max-w-site flex-1 content-start gap-6 px-4 pb-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8 lg:py-8"
      role="status"
    >
      <div className="flex flex-col gap-6 max-lg:order-2">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-9 w-40 rounded-lg" />
          <Skeleton className="h-6 w-64 rounded-md" />
          <Skeleton className="h-9 w-48 rounded-md" />
        </div>
        <Skeleton className="h-72 w-full rounded-lg" />
      </div>
      {/* The summary: a bar pinned under the header on a phone, a card beside the form above. */}
      <Skeleton className="h-12 rounded-none max-lg:order-1 max-sm:-mx-4 sm:rounded-lg lg:h-64" />
    </main>
  );
}

export type CheckoutFlowProps = {
  /** Who is selling, for the summary's one line of trust. */
  organiser: string | null;
};

export function CheckoutFlow({ organiser }: CheckoutFlowProps) {
  const { slug, id } = useParams<{ slug: string; id: string }>();
  const returned = paymentReturn(useSearchParams());
  const router = useRouter();
  const t = useTranslations('checkout');
  const locale = useLocale();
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
  const returnedUnpaid =
    (returned === 'DECLINED' || returned === 'LEFT') && !payment
      ? t(RETURNED_UNPAID[returned])
      : null;
  const problem = payments.error ?? returnedUnpaid;

  if (token === null || isMissing) {
    return <CheckoutClosed hint={t('otherTab.hint')} slug={slug} title={t('otherTab.title')} />;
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
    return <CheckoutClosed hint={t('refunded.hint')} slug={slug} title={t('refunded.title')} />;
  }

  if (isPaying || (isAwaitingPayment && checkout.status === 'OPEN')) {
    return <ConfirmingPayment id={id} token={token} onDone={setCheckout} />;
  }

  // A hold that ended is asked over the page it ended on, so the buyer sees what they had
  // (decision 865). A tab that kept no basket can only go back and choose again.
  const linesToHold = checkout.status === 'EXPIRED' ? savedLinesFor(checkout.id) : null;

  if (checkout.status === 'EXPIRED' && linesToHold === null) {
    return <CheckoutClosed hint={t('expired.hint')} slug={slug} title={t('expired.title')} />;
  }

  if (checkout.status !== 'OPEN' && checkout.status !== 'EXPIRED') {
    return <CheckoutClosed hint={t('closed.hint')} slug={slug} title={t('closed.title')} />;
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

    router.push(`/e/${slug}`);
  }

  const wallets = walletsFor(checkout);
  const confirmation = step === 'payment' ? payments.form : null;
  const isPaymentStep = confirmation !== null || (step === 'payment' && wallets.length > 0);

  return (
    <main className="mx-auto w-full max-w-site flex-1 px-4 pb-6 sm:px-8 lg:py-8">
      <div className="flex flex-col gap-6">
        {/* In the header, so the hold stays in view while the form scrolls on a phone. */}
        {linesToHold ? (
          <HoldEnded
            checkout={checkout}
            lines={linesToHold}
            onBack={(href) => {
              router.push(href);
            }}
            onHeld={(href) => {
              router.replace(href);
            }}
          />
        ) : (
          <FocusSlot>
            <HoldTimer expiresAt={checkout.expiresAt} onEnd={endHold} />
          </FocusSlot>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-8">
          <div className="flex min-w-0 flex-col gap-6 max-lg:order-2">
            {/*
             * The way back, where the buyer is and what this step is, as one tight group above the
             * form. The button keeps its shape, and its box sits on the column's edge as the step
             * circles and the heading do, so nothing in the column starts further left (decision
             * 881).
             */}
            <div className="flex flex-col items-start gap-4">
              <Button size="sm" variant="tertiary" onPress={() => void changeTickets()}>
                <ArrowLeft aria-hidden />
                {t('changeTickets')}
              </Button>
              <CheckoutSteps current={isPaymentStep ? 'Payment' : 'Your details'} />
              <Heading
                level={1}
                ref={heading}
                className="text-2xl outline-none sm:text-3xl"
                tabIndex={-1}
              >
                {isPaymentStep ? t('payment') : t('details')}
              </Heading>
            </div>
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
                    problem={problem}
                    key={confirmation.clientSecret}
                    buyer={checkout}
                    confirmation={confirmation}
                    // Back to this page in the buyer's language, if the bank sends them away.
                    returnUrl={`${window.location.origin}${getPathname({ href: `/e/${slug}/checkout/${id}`, locale })}`}
                    total={formatMoney(checkout.total)}
                    onPaid={() => {
                      setIsPaying(true);
                    }}
                  />
                ) : (
                  <WalletChoice
                    problem={problem}
                    total={formatMoney(checkout.total)}
                    wallets={wallets}
                    onChoose={(wallet) => startPayment(checkout, wallet)}
                  />
                )}
              </>
            ) : (
              <DetailsForm
                checkout={checkout}
                problem={returnedUnpaid}
                paymentFailure={payments.failure}
                isFree={checkout.total.amountMinor === 0}
                token={token}
                onPromoRemoved={refresh}
                onRetryPayment={() => startPayment(checkout)}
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
          </div>
          {/* Pinned under the header on a phone too, so the total is always in view. */}
          <div className="sticky top-14 z-20 flex flex-col gap-3 self-start max-lg:order-1 max-sm:-mx-4 lg:top-20">
            <OrderSummary
              checkout={checkout}
              organiser={organiser}
              footer={<PromoField checkout={checkout} token={token} onChange={changePromo} />}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
