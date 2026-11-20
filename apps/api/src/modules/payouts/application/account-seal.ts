import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { open, seal, type SealKeyRing } from '#core/sealing/sealed-text.js';

import { accountSealRing } from '../domain/account-seal-ring.js';

/**
 * Seals an organiser's bank account number at rest (decision 464). Bound to the organisation, so a
 * sealed number moved onto another organisation's row won't open there. A malformed
 * `PAYOUT_SEAL_KEYS` throws here, at boot, rather than when someone next pays out (decision 809).
 */
@Injectable()
export class AccountSeal {
  private readonly ring: SealKeyRing;

  constructor(env: EnvService) {
    this.ring = accountSealRing(env.get('BETTER_AUTH_SECRET'), env.get('PAYOUT_SEAL_KEYS'));
  }

  seal(accountNumber: string, organizationId: string): string {
    return seal(this.ring, accountNumber, organizationId);
  }

  open(sealed: string, organizationId: string): string {
    return open(this.ring, sealed, organizationId);
  }
}
