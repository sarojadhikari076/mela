import type { CheckoutView } from '@mela/contracts';
import {
  initPaymentSheet,
  initStripe,
  PaymentSheetError,
  PlatformPay,
  presentPaymentSheet,
} from '@stripe/stripe-react-native';

/** Apple Pay's merchant, as `app.config.ts` registers it (decision 976). */
const APPLE_PAY_MERCHANT_ID = 'merchant.com.melatickets';

/** Where a bank's own page sends the buyer back, by Mela's scheme: Stripe takes no universal link. */
export const STRIPE_RETURN_URL = 'mela://stripe-redirect';

/**
 * The country a wallet names as the seller's. Stripe here sells only in pounds, dollars and
 * Australian dollars (decision 427), each through an organiser whose account is in that country,
 * so the currency says which; the API names no account country to the app yet (doc 20).
 */
const MERCHANT_COUNTRIES: Partial<Record<string, string>> = { GBP: 'GB', USD: 'US', AUD: 'AU' };

export type StripeConfirmation = {
  publishableKey: string;
  accountId: string;
  clientSecret: string;
};

/** How the sheet ended: paid, closed by the buyer (the hold stays), or refused with a reason. */
export type StripeOutcome =
  { kind: 'paid' } | { kind: 'closed' } | { kind: 'failed'; message: string };

type PayArgs = {
  confirmation: StripeConfirmation;
  checkout: CheckoutView;
  /** Who's selling, as the sheet and Apple Pay's summary name them. */
  organiserName: string;
  /** The buyer's language's words for the wallet's line: "Tickets for …". */
  summaryLabel: string;
};

/** "1234.50" from 123450 pence: Apple Pay's summary takes a decimal string in major units. */
function majorUnits({ amountMinor }: CheckoutView['total']): string {
  return (amountMinor / 100).toFixed(2);
}

/**
 * Pays a checkout with Stripe's PaymentSheet on the organiser's own account (decision 976), the
 * direct charge the storefront makes: Stripe is started on that account each time, since two
 * events can be two organisers. Apple Pay and Google Pay lead, a card below them, and the bank's
 * own check opens and comes back through Mela's scheme. Mela never sees the card.
 */
export async function payWithStripe({
  confirmation,
  checkout,
  organiserName,
  summaryLabel,
}: PayArgs): Promise<StripeOutcome> {
  const country = MERCHANT_COUNTRIES[checkout.total.currency] ?? 'GB';

  await initStripe({
    publishableKey: confirmation.publishableKey,
    stripeAccountId: confirmation.accountId,
    merchantIdentifier: APPLE_PAY_MERCHANT_ID,
    urlScheme: 'mela',
  });

  const fullName = `${checkout.firstName} ${checkout.lastName}`.trim();
  const ready = await initPaymentSheet({
    paymentIntentClientSecret: confirmation.clientSecret,
    merchantDisplayName: organiserName,
    returnURL: STRIPE_RETURN_URL,
    // Tickets need an answer now, so a payment that settles days later isn't offered.
    allowsDelayedPaymentMethods: false,
    applePay: {
      merchantCountryCode: country,
      cartItems: [
        {
          paymentType: PlatformPay.PaymentType.Immediate,
          label: summaryLabel,
          amount: majorUnits(checkout.total),
        },
      ],
    },
    googlePay: {
      merchantCountryCode: country,
      currencyCode: checkout.total.currency,
      testEnv: confirmation.publishableKey.startsWith('pk_test_'),
    },
    defaultBillingDetails: {
      ...(fullName !== '' && { name: fullName }),
      ...(checkout.email !== '' && { email: checkout.email }),
      ...(checkout.addressLine1 !== '' && {
        address: {
          line1: checkout.addressLine1,
          line2: checkout.addressLine2,
          city: checkout.city,
          postalCode: checkout.postcode,
          country: checkout.country,
        },
      }),
    },
  });

  if (ready.error) {
    return { kind: 'failed', message: ready.error.localizedMessage ?? ready.error.message };
  }

  const { error } = await presentPaymentSheet();

  if (error === undefined) {
    return { kind: 'paid' };
  }

  return error.code === PaymentSheetError.Canceled
    ? { kind: 'closed' }
    : { kind: 'failed', message: error.localizedMessage ?? error.message };
}
