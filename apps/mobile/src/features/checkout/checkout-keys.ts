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
export function forgetCheckout(id: string): void {
  tokens.delete(id);
  lines.delete(id);
  void PHONE.forget(tokenKey(id)).catch(() => undefined);
}
