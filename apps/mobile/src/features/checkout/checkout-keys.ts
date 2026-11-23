import type { CheckoutLineInput } from '@mela/contracts';
import { randomUUID } from 'expo-crypto';

import { PHONE } from '../../shared/phone';

const DEVICE = 'device-key';

/**
 * This phone's key, made once and kept (doc 07): the API lets one device hold only a few
 * checkouts at once, so a phone can't hoard capacity for a crowd.
 */
export function deviceKey(): string {
  const kept = PHONE.read(DEVICE);

  if (kept !== null) {
    return kept;
  }

  const made = randomUUID();

  PHONE.write(DEVICE, made);

  return made;
}

/** Each open checkout's token, which only this phone holds, kept for the length of a hold. */
const tokens = new Map<string, string>();
/** What each checkout held, so an ended hold can be asked for again in one tap. */
const lines = new Map<string, CheckoutLineInput[]>();

const tokenKey = (id: string) => `checkout-${id}`;

export function keepCheckout(id: string, token: string, held: CheckoutLineInput[]): void {
  tokens.set(id, token);
  lines.set(id, held);
  // In the Keychain too, so a checkout survives the app being closed mid-hold.
  PHONE.write(tokenKey(id), token);
}

export function checkoutToken(id: string): string | null {
  return tokens.get(id) ?? PHONE.read(tokenKey(id));
}

export function heldLines(id: string): CheckoutLineInput[] | null {
  return lines.get(id) ?? null;
}

/** A finished or abandoned checkout's token is of no more use, so the phone lets it go. */
const PAID = 'checkouts-paid';

/**
 * The checkouts Stripe's sheet said were paid and whose order the phone hasn't seen yet (decision
 * 1063), kept on the phone so a closed app still finds them: the screen shows "checking" rather
 * than Pay again, and the next launch finishes them.
 */
export function paidCheckouts(): string[] {
  const kept = PHONE.read(PAID);

  try {
    const ids: unknown = kept === null ? [] : JSON.parse(kept);

    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function markPaid(id: string): void {
  PHONE.write(PAID, JSON.stringify([...new Set([...paidCheckouts(), id])]));
}

export function isMarkedPaid(id: string): boolean {
  return paidCheckouts().includes(id);
}

export function forgetCheckout(id: string): void {
  tokens.delete(id);
  lines.delete(id);
  void PHONE.forget(tokenKey(id)).catch(() => undefined);
  PHONE.write(PAID, JSON.stringify(paidCheckouts().filter((paid) => paid !== id)));
}
