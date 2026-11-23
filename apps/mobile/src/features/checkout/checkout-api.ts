import {
  attempt,
  checkoutsControllerApplyPromoCode,
  checkoutsControllerCancel,
  checkoutsControllerConfirmPayment,
  checkoutsControllerCreate,
  checkoutsControllerFind,
  checkoutsControllerRemovePromoCode,
  checkoutsControllerRequestPhoneCode,
  checkoutsControllerSaveDetails,
  checkoutsControllerStartPayment,
  checkoutsControllerVerifyPhoneCode,
  type Attempt,
} from '@mela/api-client';
import {
  checkoutPaymentSchema,
  checkoutSchema,
  createdCheckoutSchema,
  type CheckoutDetails,
  type CheckoutLineInput,
  type CheckoutPayment,
  type CheckoutView,
  type CreatedCheckout,
  type Language,
  type SmsCountry,
} from '@mela/contracts';
import type { z } from 'zod';

import { api } from '../../shared/session';

/** A refusal as the screen shows it: its code, for the buyer's words, and the API's own. */
export type Refusal = { code: string | null; status: number | null; message: string };

export type Outcome<Data> = { ok: true; data: Data } | { ok: false; refusal: Refusal };

/** The answer read through its schema, so nothing the screens trust arrives unchecked. */
function read<Schema extends z.ZodType>(
  result: Attempt<unknown>,
  schema: Schema,
): Outcome<z.infer<Schema>> {
  if (!result.ok) {
    return {
      ok: false,
      refusal: { code: result.code, status: result.status, message: result.message },
    };
  }

  const parsed = schema.safeParse(result.data);

  return parsed.success
    ? { ok: true, data: parsed.data }
    : { ok: false, refusal: { code: null, status: null, message: '' } };
}

export type NewCheckout = {
  eventSlug: string;
  lines: CheckoutLineInput[];
  clientKey: string;
  deviceKey: string;
  language: Language;
};

/** Holds the tickets for the buyer (doc 07): the same `clientKey` returns the same checkout. */
export async function holdTickets(input: NewCheckout): Promise<Outcome<CreatedCheckout>> {
  return read(
    await attempt(() => checkoutsControllerCreate({ client: api, body: input })),
    createdCheckoutSchema,
  );
}

/**
 * Every call on a checkout, each with the secret token that proves this phone made it, sent in a
 * header so it never reaches an address a server logs (doc 08).
 */
export function checkoutCalls(id: string, token: string) {
  const on = { client: api, path: { id }, headers: { 'x-checkout-token': token } };

  return {
    find: async (): Promise<Outcome<CheckoutView>> =>
      read(await attempt(() => checkoutsControllerFind(on)), checkoutSchema),
    saveDetails: async (details: CheckoutDetails): Promise<Outcome<CheckoutView>> =>
      read(
        await attempt(() => checkoutsControllerSaveDetails({ ...on, body: details })),
        checkoutSchema,
      ),
    startPayment: async (language: Language): Promise<Outcome<CheckoutPayment>> =>
      read(
        await attempt(() =>
          checkoutsControllerStartPayment({ ...on, body: { provider: 'STRIPE', language } }),
        ),
        checkoutPaymentSchema,
      ),
    confirmPayment: async (): Promise<Outcome<CheckoutView>> =>
      read(await attempt(() => checkoutsControllerConfirmPayment(on)), checkoutSchema),
    applyPromo: async (code: string): Promise<Outcome<CheckoutView>> =>
      read(
        await attempt(() => checkoutsControllerApplyPromoCode({ ...on, body: { code } })),
        checkoutSchema,
      ),
    removePromo: async (): Promise<Outcome<CheckoutView>> =>
      read(await attempt(() => checkoutsControllerRemovePromoCode(on)), checkoutSchema),
    requestPhoneCode: async (phone: string, country: SmsCountry): Promise<Outcome<unknown>> => {
      const result = await attempt(() =>
        checkoutsControllerRequestPhoneCode({
          ...on,
          body: { phone, country, channel: 'SMS' },
        }),
      );

      return result.ok
        ? { ok: true, data: result.data }
        : {
            ok: false,
            refusal: { code: result.code, status: result.status, message: result.message },
          };
    },
    verifyPhoneCode: async (code: string): Promise<Outcome<CheckoutView>> =>
      read(
        await attempt(() => checkoutsControllerVerifyPhoneCode({ ...on, body: { code } })),
        checkoutSchema,
      ),
    /** Lets the tickets go, as Change tickets does. A failure changes nothing for the buyer. */
    cancel: async (): Promise<void> => {
      await attempt(() => checkoutsControllerCancel(on));
    },
  };
}

export type CheckoutCalls = ReturnType<typeof checkoutCalls>;
