'use client';

import { ArrowLeft, Pencil } from '@gravity-ui/icons';
import { Button, Heading, Skeleton } from '@heroui/react';
import {
  attempt,
  checkoutsControllerCancel,
  checkoutsControllerFind,
  checkoutsControllerStartPayment,
} from '@mela/api-client';
import {
  checkoutPaymentSchema,
  checkoutSchema,
  type CheckoutPayment,
  type CheckoutView,
} from '@mela/contracts';
import { formatMoney } from '@mela/i18n';
import { Breakable, Problem } from '@mela/ui';
import type { Route } from 'next';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { browserApi, readCheckoutToken } from '../../lib/browser-api';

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
import { PaymentStep } from './payment-step';
import { PromoField } from './promo-field';

const NO_PAYMENT = "We couldn't start your payment. You haven't been charged.";

/**
 * Coming back from a bank that refused. Stripe appends `redirect_status` — `succeeded`, `pending`
 * or `failed` — and reading its *presence* rather than its value used to dead-end a declined
 * buyer: `failed` entered the confirmation poll, which waits for the checkout to leave `OPEN`, and
 * a declined payment never does. After thirty seconds the page said their tickets would be emailed
 * to them, which was untrue; the parameter stayed in the address, so a reload went straight back
 * in; and nothing led to the payment form again, so the hold simply ran out.
 *
 * The poll's own timeout copy is right for what it was written for — a slow bank or a late webhook
 * on a payment that did go through — so it is left alone. Guessing "declined" there is how
 * somebody gets charged twice.
 */
const DECLINED =
  'Your bank didn’t approve that payment, and nothing has left your account. ' +
  'Check your details and try again, or use another card.';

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

export type BuyerRecapProps = { checkout: CheckoutView; onEdit: () => void };

function BuyerRecap({ checkout, onEdit }: BuyerRecapProps) {
  const { firstName, lastName, email, phone } = checkout;

  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-border bg-surface p-4">
      <div className="flex min-w-0 flex-col text-sm">
        <span className="font-medium">
          {firstName} {lastName}
        </span>
        <Breakable className="text-muted" value={email} />
        <span className="text-muted">{phone}</span>
      </div>
      <Button size="sm" variant="ghost" onPress={onEdit}>
        <Pencil aria-hidden />
        Change
      </Button>
    </div>
  );
}

export function CheckoutFlow() {
  const { slug, id } = useParams<{ slug: string; id: string }>();
  const redirectStatus = useSearchParams().get('redirect_status');
  const router = useRouter();
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [checkout, setCheckout] = useState<CheckoutView | null>(null);
  const [isMissing, setIsMissing] = useState(false);
  const [isUnreachable, setIsUnreachable] = useState(false);
  const [step, setStep] = useState<'details' | 'payment'>('details');
  const [payment, setPayment] = useState<CheckoutPayment | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isPaying, setIsPaying] = useState(false);
  // The countdown is only a display, and a phone's clock can run fast, so reaching zero asks the
  // server rather than concluding. Doc 07: the hold ends when the server says it has. Before this,
  // a fast clock shut a buyer out of a live hold with no way back.
  const endHold = useCallback(() => {
    void (async () => {
      const result = await attempt(() =>
        checkoutsControllerFind({
          client: browserApi,
          path: { id },
          headers: { 'x-checkout-token': readCheckoutToken(id) ?? '' },
        }),
      );

      if (result.ok && result.data) {
        setCheckout(checkoutSchema.parse(result.data));
      }
    })();
  }, [id]);
  const heading = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef(step);

  const isAwaitingPayment = redirectStatus === 'succeeded' || redirectStatus === 'pending';
  // Derived rather than stored, so reloading the same address says the same thing, and it clears
  // itself once starting a fresh payment has given us a new client secret.
  const problem = paymentError ?? (redirectStatus === 'failed' && !payment ? DECLINED : null);

  // Keyboard and screen reader users start the new step at its top, not on a button that's gone.
  useEffect(() => {
    if (shownStep.current !== step) {
      shownStep.current = step;
      heading.current?.focus();
    }
  }, [step]);

  useEffect(() => {
    const saved = readCheckoutToken(id);

    queueMicrotask(() => {
      setToken(saved);
    });

    if (!saved) {
      return;
    }

    void (async () => {
      const result = await attempt(() =>
        checkoutsControllerFind({
          client: browserApi,
          path: { id },
          headers: { 'x-checkout-token': saved },
        }),
      );

      if (result.ok) {
        setCheckout(result.data ? checkoutSchema.parse(result.data) : null);
        setIsMissing(!result.data);

        return;
      }

      // Only the server refusing means this link is wrong. No reply at all, or a 5xx, says nothing
      // about the checkout, and telling a buyer their link can't be opened sent them back to the
      // event to start again when their hold was still perfectly good.
      if (result.status !== null && result.status < 500) {
        setIsMissing(true);

        return;
      }

      setIsUnreachable(true);
    })();
  }, [id]);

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

  async function startPayment(saved: CheckoutView) {
    const headers = { 'x-checkout-token': token ?? '' };

    setPaymentError(null);

    const result = await attempt(
      () => checkoutsControllerStartPayment({ client: browserApi, path: { id }, headers }),
      NO_PAYMENT,
    );

    if (!result.ok) {
      setPaymentError(result.message);
      // A refusal can mean another tab changed the basket, so the total shown is read again.
      return refresh();
    }

    const started = checkoutPaymentSchema.parse(result.data);

    if (started.orderCode === null) {
      setPayment(started);
      setStep('payment');
    } else {
      // A free order is already placed, and its code is in this very reply. The confirmation is
      // shown from that, never from the read below: when that read failed, a buyer who already
      // owned tickets was put back on the details form and then told they hadn't been charged.
      setCheckout({ ...saved, status: 'COMPLETED', orderCode: started.orderCode });
    }

    // Starting payment extends the hold, so the new expiry is read back. A failure here leaves the
    // state as it is, because what we already hold is newer than anything this could restore.
    const finished = await attempt(() =>
      checkoutsControllerFind({ client: browserApi, path: { id }, headers }),
    );

    if (finished.ok && finished.data) {
      setCheckout(checkoutSchema.parse(finished.data));
    }
  }

  /** Stripe's payment has been replaced for the new price, so the form needs the new one. */
  async function changePromo(saved: CheckoutView) {
    setCheckout(saved);

    if (step === 'payment') {
      await startPayment(saved);
    }
  }

  async function refresh() {
    const { data } = await checkoutsControllerFind({
      client: browserApi,
      path: { id },
      headers: { 'x-checkout-token': token ?? '' },
    });

    if (data) {
      setCheckout(checkoutSchema.parse(data));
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

  const isPaymentStep = step === 'payment' && payment?.clientSecret;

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
                <PaymentStep
                  key={payment.clientSecret}
                  buyer={checkout}
                  payment={payment}
                  returnUrl={`${window.location.origin}/e/${slug}/checkout/${id}`}
                  total={formatMoney(checkout.total)}
                  onPaid={() => {
                    setIsPaying(true);
                  }}
                />
              </>
            ) : (
              <DetailsForm
                checkout={checkout}
                isFree={checkout.total.amountMinor === 0}
                token={token}
                onPromoRemoved={refresh}
                onSaved={async (saved) => {
                  setCheckout(saved);
                  await startPayment(saved);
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
