'use client';

import {
  AlertContent,
  AlertDescription,
  AlertIndicator,
  AlertRoot,
  Button,
  buttonVariants,
  Checkbox,
  Description,
  FieldError,
  Form,
  Input,
  Label,
  Skeleton,
  Spinner,
  TextField,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  checkoutsControllerCancel,
  checkoutsControllerConfirmPayment,
  checkoutsControllerFind,
  checkoutsControllerSaveDetails,
  checkoutsControllerStartPayment,
} from '@ticketpulse/api-client';
import {
  checkoutDetailsSchema,
  checkoutPaymentSchema,
  checkoutSchema,
  type CheckoutDetails,
  type CheckoutPayment,
  type CheckoutView,
} from '@ticketpulse/contracts';
import { formatMoney } from '@ticketpulse/i18n';
import type { Route } from 'next';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { PaymentStep } from './payment-step';
import { Controller, useForm, type Control, type FieldPath } from 'react-hook-form';

import { browserApi, problemMessage, readCheckoutToken } from '../lib/browser-api';

const UNREACHABLE = "We couldn't reach the server. Your details haven't been saved.";
const NO_PAYMENT = "We couldn't start your payment. You haven't been charged.";
const CONFIRM_EVERY_MS = 2_000;
const CONFIRM_ATTEMPTS = 15;
const WARNING_MS = 2 * 60 * 1_000;
const TICK_MS = 1_000;

function Problem({ message }: { message: string }) {
  return (
    <AlertRoot status="danger">
      <AlertIndicator />
      <AlertContent>
        <AlertDescription>{message}</AlertDescription>
      </AlertContent>
    </AlertRoot>
  );
}

/** Only a display. The server releases the hold whatever this says. */
function Countdown({ expiresAt, onEnd }: { expiresAt: string; onEnd: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const left = new Date(expiresAt).getTime() - now;

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, TICK_MS);

    return () => {
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (left <= 0) {
      onEnd();
    }
  }, [left, onEnd]);

  const seconds = Math.max(0, Math.ceil(left / TICK_MS));
  const clock = `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`;

  return (
    <p className={left < WARNING_MS ? 'font-semibold text-danger' : 'text-muted'} role="timer">
      Tickets held for {clock}
    </p>
  );
}

function Summary({ checkout }: { checkout: CheckoutView }) {
  return (
    <section aria-label="Order summary" className="flex flex-col gap-3 rounded-lg bg-surface p-4">
      <h2 className="font-semibold">{checkout.eventName}</h2>
      <ul className="flex flex-col gap-2">
        {checkout.lines.map((line) => (
          <li key={line.id} className="flex justify-between gap-4 text-sm">
            <span>
              {line.quantity} × {line.name}
              {line.choices.length > 0 && (
                <span className="block text-muted">{line.choices.join(', ')}</span>
              )}
            </span>
            <span className="shrink-0">{formatMoney(line.total)}</span>
          </li>
        ))}
        {checkout.bookingFee.amountMinor > 0 && (
          <li className="flex justify-between gap-4 text-sm">
            <span>Booking fee</span>
            <span>{formatMoney(checkout.bookingFee)}</span>
          </li>
        )}
      </ul>
      <p className="flex justify-between gap-4 border-t border-separator pt-3 font-semibold">
        <span>Total</span>
        <span>{formatMoney(checkout.total)}</span>
      </p>
    </section>
  );
}

function Field({
  control,
  name,
  label,
  type = 'text',
  autoComplete,
  description,
}: {
  control: Control<CheckoutDetails>;
  name: FieldPath<CheckoutDetails>;
  label: string;
  type?: 'text' | 'email';
  autoComplete: string;
  description?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          fullWidth
          isRequired
          isInvalid={fieldState.invalid}
          name={field.name}
          type={type}
          validationBehavior="aria"
          value={String(field.value)}
          onBlur={field.onBlur}
          onChange={field.onChange}
        >
          <Label>{label}</Label>
          <Input ref={field.ref} autoComplete={autoComplete} variant="secondary" />
          {description && !fieldState.invalid && <Description>{description}</Description>}
          <FieldError>{fieldState.error?.message}</FieldError>
        </TextField>
      )}
    />
  );
}

function Details({
  checkout,
  isFree,
  token,
  onSaved,
}: {
  checkout: CheckoutView;
  isFree: boolean;
  token: string;
  onSaved: (checkout: CheckoutView) => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const { control, handleSubmit, formState } = useForm<CheckoutDetails>({
    resolver: zodResolver(checkoutDetailsSchema),
    defaultValues: {
      firstName: checkout.firstName,
      lastName: checkout.lastName,
      email: checkout.email,
      ageConfirmed: checkout.ageConfirmed,
    },
    mode: 'onTouched',
  });

  async function save(body: CheckoutDetails) {
    setError(null);

    try {
      const { data, error: problem } = await checkoutsControllerSaveDetails({
        client: browserApi,
        path: { id: checkout.id },
        headers: { 'x-checkout-token': token },
        body,
      });

      if (data) {
        await onSaved(checkoutSchema.parse(data));
      } else {
        setError(problemMessage(problem, UNREACHABLE));
      }
    } catch {
      setError(UNREACHABLE);
    }
  }

  return (
    <Form
      className="flex flex-col gap-4"
      validationBehavior="aria"
      onSubmit={(event) => void handleSubmit(save)(event)}
    >
      {error && <Problem message={error} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field autoComplete="given-name" control={control} label="First name" name="firstName" />
        <Field autoComplete="family-name" control={control} label="Last name" name="lastName" />
      </div>
      <Field
        autoComplete="email"
        control={control}
        description="Your tickets go here."
        label="Email"
        name="email"
        type="email"
      />
      {checkout.minimumAge !== null && (
        <Controller
          control={control}
          name="ageConfirmed"
          render={({ field }) => (
            <Checkbox isSelected={field.value} onChange={field.onChange}>
              <Checkbox.Control>
                <Checkbox.Indicator />
              </Checkbox.Control>
              <Checkbox.Content>
                <Label>
                  Everyone in this order will be {checkout.minimumAge} or over. ID may be checked.
                </Label>
              </Checkbox.Content>
            </Checkbox>
          )}
        />
      )}
      <Button type="submit" isPending={formState.isSubmitting}>
        {({ isPending }) => (
          <>
            {isPending && <Spinner color="current" size="sm" />}
            {isFree ? 'Get tickets' : 'Continue to payment'}
          </>
        )}
      </Button>
    </Form>
  );
}

function Ended({ slug, message }: { slug: string; message: string }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      <h1 className="font-display text-2xl font-bold">{message}</h1>
      <Link className={buttonVariants()} href={`/e/${slug}` as Route}>
        Back to the event
      </Link>
    </div>
  );
}

function Confirmed({ checkout }: { checkout: CheckoutView }) {
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6 py-8">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="font-display text-3xl font-bold">You&apos;re going!</h1>
        <p>
          Your order is <strong>{checkout.orderCode}</strong>. We&apos;re emailing your tickets to{' '}
          {checkout.email}.
        </p>
        <Link
          className={buttonVariants({ className: 'self-center' })}
          href={`/orders/${checkout.orderCode ?? ''}#${checkout.orderToken ?? ''}` as Route}
        >
          View your tickets
        </Link>
      </div>
      <Summary checkout={checkout} />
    </div>
  );
}

/**
 * Stripe's redirect proves nothing, so this asks the API, which asks Stripe. A slow bank or a late
 * webhook is normal, so it waits before saying anything has gone wrong.
 */
function Confirming({
  id,
  token,
  onDone,
}: {
  id: string;
  token: string;
  onDone: (checkout: CheckoutView) => void;
}) {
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
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
      {!hasGivenUp && <Spinner />}
      <h1 className="font-display text-2xl font-bold">
        {hasGivenUp ? "We're still checking your payment" : 'Confirming your payment'}
      </h1>
      <p className="text-muted">
        {hasGivenUp
          ? "If it went through, your tickets will be emailed to you. You won't be charged twice."
          : 'This usually takes a few seconds.'}
      </p>
    </div>
  );
}

export function CheckoutFlow() {
  const { slug, id } = useParams<{ slug: string; id: string }>();
  const hasPaid = useSearchParams().has('redirect_status');
  const router = useRouter();
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [checkout, setCheckout] = useState<CheckoutView | null>(null);
  const [isMissing, setIsMissing] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);
  const [hasDetails, setHasDetails] = useState(false);
  const [payment, setPayment] = useState<CheckoutPayment | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isPaying, setIsPaying] = useState(false);

  useEffect(() => {
    const saved = readCheckoutToken(id);

    queueMicrotask(() => {
      setToken(saved);
    });

    if (!saved) {
      return;
    }

    void checkoutsControllerFind({
      client: browserApi,
      path: { id },
      headers: { 'x-checkout-token': saved },
    })
      .then(({ data }) => {
        setCheckout(data ? checkoutSchema.parse(data) : null);
        setIsMissing(!data);
      })
      .catch(() => {
        setIsMissing(true);
      });
  }, [id]);

  if (token === null || isMissing) {
    return <Ended message="This checkout can't be opened here" slug={slug} />;
  }

  if (token === undefined || !checkout) {
    return <Skeleton className="h-64 rounded-lg" />;
  }

  if (checkout.status === 'COMPLETED' && checkout.orderCode) {
    return <Confirmed checkout={checkout} />;
  }

  if (checkout.status === 'REFUNDED') {
    return (
      <Ended
        message="Those tickets sold before your payment finished, so we've refunded you in full"
        slug={slug}
      />
    );
  }

  if (isPaying || (hasPaid && checkout.status === 'OPEN')) {
    return <Confirming id={id} token={token} onDone={setCheckout} />;
  }

  if (hasEnded || checkout.status === 'EXPIRED') {
    return <Ended message="Your hold has ended, and the tickets were released" slug={slug} />;
  }

  if (checkout.status !== 'OPEN') {
    return <Ended message="This checkout has closed" slug={slug} />;
  }

  async function startPayment(saved: CheckoutView) {
    const headers = { 'x-checkout-token': token ?? '' };

    setPaymentError(null);

    try {
      const { data, error } = await checkoutsControllerStartPayment({
        client: browserApi,
        path: { id },
        headers,
      });

      if (!data) {
        setPaymentError(problemMessage(error, NO_PAYMENT));
        return;
      }

      const started = checkoutPaymentSchema.parse(data);

      if (started.orderCode === null) {
        setPayment(started);
      }

      // Starting payment extends the hold, and a free order has just finished.
      const { data: finished } = await checkoutsControllerFind({
        client: browserApi,
        path: { id },
        headers,
      });

      setCheckout(finished ? checkoutSchema.parse(finished) : saved);
    } catch {
      setPaymentError(NO_PAYMENT);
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

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_24rem]">
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-3xl font-bold">Checkout</h1>
          <Countdown
            expiresAt={checkout.expiresAt}
            onEnd={() => {
              setHasEnded(true);
            }}
          />
        </div>
        {paymentError && <Problem message={paymentError} />}
        {hasDetails && payment?.clientSecret ? (
          <PaymentStep
            payment={payment}
            returnUrl={`${window.location.origin}/e/${slug}/checkout/${id}`}
            total={formatMoney(checkout.total)}
            onPaid={() => {
              setIsPaying(true);
            }}
          />
        ) : (
          <Details
            checkout={checkout}
            isFree={checkout.total.amountMinor === 0}
            token={token}
            onSaved={async (saved) => {
              setCheckout(saved);
              setHasDetails(true);
              await startPayment(saved);
            }}
          />
        )}
        <Button className="self-start" variant="ghost" onPress={() => void changeTickets()}>
          Change tickets
        </Button>
      </div>
      <div className="lg:sticky lg:top-8 lg:self-start">
        <Summary checkout={checkout} />
      </div>
    </div>
  );
}
