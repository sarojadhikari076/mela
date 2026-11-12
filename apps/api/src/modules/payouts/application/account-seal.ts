import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';

import { deriveKey, open, seal } from '../domain/sealed-text.js';

/** The purpose the key is derived for, so it opens nothing else the server's secret protects. */
const PURPOSE = 'payout-account-number';

/**
 * Seals an organiser's bank account number at rest (decision 464). Bound to the organisation, so a
 * sealed number moved onto another organisation's row won't open there.
 */
@Injectable()
export class AccountSeal {
  private readonly key: Buffer;

  constructor(env: EnvService) {
    this.key = deriveKey(env.get('BETTER_AUTH_SECRET'), PURPOSE);
  }

  seal(accountNumber: string, organizationId: string): string {
    return seal(this.key, accountNumber, organizationId);
  }

  open(sealed: string, organizationId: string): string {
    return open(this.key, sealed, organizationId);
  }
}
