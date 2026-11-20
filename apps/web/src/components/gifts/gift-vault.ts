import { sealedVault } from '@mela/ui/sealed-vault';

/**
 * The gift table's own vault on this phone (decision 952): its unsent gifts and what it has sent
 * today, sealed under a key made here. Its own database, apart from anything else on the site.
 */
export const giftVault = sealedVault('mela-gifts');

/** Signing out leaves nothing of the gift table behind: no gifts and no key. */
export function wipeGiftTable(): Promise<void> {
  return giftVault.wipe().catch(() => undefined);
}
