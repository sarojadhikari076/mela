import { ringFor, type SealKeyRing } from '#core/sealing/sealed-text.js';

/** The purpose the gift keys are derived for, so they open nothing else the ring seals. */
const GIFT_SEAL_PURPOSE = 'gift-ledger';

/**
 * The ring that seals the sagun ledger (decision 954): `PAYOUT_SEAL_KEYS`, the one ring of seal keys
 * (809), each passed through HKDF for gifts alone, and the key derived from `BETTER_AUTH_SECRET`
 * while the ring is empty. `pnpm payouts:reseal` moves gifts onto a new key with bank accounts.
 */
export function giftSealRing(secret: string, keys: string | undefined): SealKeyRing {
  return ringFor(secret, keys, GIFT_SEAL_PURPOSE);
}

/** What a gift's seal is bound to: its function and its key, so it opens on no other row. */
export const giftContext = (bookingId: string, clientKey: string) =>
  `gift:${bookingId}:${clientKey}`;

/** What a given gift's seal is bound to: the host's number whose book it is in. */
export const givenContext = (ownerPhone: string) => `given:${ownerPhone}`;
