import { deriveKey, parseSealKeys, type SealKeyRing } from '#core/sealing/sealed-text.js';

/** The purpose the legacy key is derived for, so it opens nothing else the server's secret protects. */
const PURPOSE = 'payout-account-number';

/**
 * The ring that seals organisers' bank account numbers (decisions 464 and 809): the keys in
 * `PAYOUT_SEAL_KEYS`, newest first, and the key derived from `BETTER_AUTH_SECRET` that sealed
 * every number before them.
 */
export function accountSealRing(secret: string, keys: string | undefined): SealKeyRing {
  return { keys: parseSealKeys(keys), legacy: deriveKey(secret, PURPOSE) };
}
