import type { CheckoutDetails, CheckoutView, Language } from '@mela/contracts';
import { randomUUID } from 'expo-crypto';

import { holdTickets, type CheckoutCalls, type Outcome, type Refusal } from './checkout-api';
import { deviceKey, forgetCheckout, heldLines, keepCheckout } from './checkout-keys';
import { payWithStripe } from './stripe-pay';

/** How often, and how many times, a paid checkout is asked whether its order exists (doc 07). */
const CONFIRM_EVERY_MS = 2_000;
const CONFIRM_TRIES = 15;

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Asks the API, every two seconds for half a minute, whether a paid checkout's order exists, as
 * the storefront does. Null when it's still open after that: the payment is still being checked,
 * and the buyer is never asked to pay twice.
 */
export async function confirmPaid(calls: CheckoutCalls): Promise<CheckoutView | null> {
  for (let tried = 0; tried < CONFIRM_TRIES; tried += 1) {
    const confirmed = await calls.confirmPayment();

    if (confirmed.ok && confirmed.data.status !== 'OPEN') {
      return confirmed.data;
    }

    await wait(CONFIRM_EVERY_MS);
  }

  return null;
}

/**
 * An ended hold's tickets asked for again (doc 07), the same lines in a new checkout, which takes
 * the old one's place on this phone. Null when this phone no longer knows what it held.
 */
export async function holdAgain(
  id: string,
  eventSlug: string,
  language: Language,
): Promise<Outcome<string> | null> {
  const lines = heldLines(id);

  if (lines === null) {
    return null;
  }

  const held = await holdTickets({
    eventSlug,
    lines,
    clientKey: randomUUID(),
    deviceKey: deviceKey(),
    language,
  });

  if (!held.ok) {
    return held;
  }

  keepCheckout(held.data.id, held.data.token, lines);
  forgetCheckout(id);

  return { ok: true, data: held.data.id };
}

/** How paying ended, for the screen to say: each step's refusal, a free order, or Stripe's word. */
export type PaymentEnd =
  | { kind: 'refused'; refusal: Refusal; isPromo: boolean }
  | { kind: 'free'; checkout: CheckoutView | null }
  | { kind: 'walletSoon' }
  | { kind: 'closed' }
  | { kind: 'failed'; message: string }
  | { kind: 'paid' };

type PaymentArgs = {
  calls: CheckoutCalls;
  details: CheckoutDetails;
  organiserName: string;
  language: Language;
  /** "Tickets for …" in the buyer's language, for Apple Pay's summary. */
  summaryLabel: (eventName: string) => string;
  /** Each checkout the API answers with on the way, shown as it comes. */
  onCheckout: (checkout: CheckoutView) => void;
};

/**
 * Paying a checkout, step by step as the storefront does (doc 07): the details saved, the payment
 * started, then Stripe's sheet; a free order finishes as it starts. Nothing here is retried: a
 * buyer presses Pay again, and the API answers with the payment already open (decision 620).
 */
export async function payCheckout({
  calls,
  details,
  organiserName,
  language,
  summaryLabel,
  onCheckout,
}: PaymentArgs): Promise<PaymentEnd> {
  const saved = await calls.saveDetails(details);

  if (!saved.ok) {
    return {
      kind: 'refused',
      refusal: saved.refusal,
      isPromo: saved.refusal.code === 'PROMO_CODE_NOT_VALID',
    };
  }

  onCheckout(saved.data);

  const started = await calls.startPayment(language);

  if (!started.ok) {
    return { kind: 'refused', refusal: started.refusal, isPromo: false };
  }

  const { confirmation } = started.data;

  if (confirmation === null) {
    // A free order is finished as it starts; reading it back brings its tickets' token.
    const read = await calls.find();

    return { kind: 'free', checkout: read.ok ? read.data : null };
  }

  if (confirmation.provider !== 'STRIPE') {
    return { kind: 'walletSoon' };
  }

  return payWithStripe({
    confirmation,
    checkout: saved.data,
    organiserName,
    summaryLabel: summaryLabel(saved.data.eventName),
  });
}
