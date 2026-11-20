import { sealedVault } from '@mela/ui/sealed-vault';

/**
 * The door's own vault (doc 07): tickets, scans waiting to be sent and the session, sealed under a
 * key made on this phone. See `@mela/ui/sealed-vault` and doc 14.
 */
const vault = sealedVault('mela-door');

export const { seal, unseal, forget, sealedNames, wipe } = vault;
