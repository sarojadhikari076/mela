import { GIFT_METHODS } from '@mela/contracts';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';
import { open, seal, type SealKeyRing } from '#core/sealing/sealed-text.js';

import { giftContext, giftSealRing, givenContext } from '../domain/gift-seal-ring.js';
import type { GiftContent, GivenContent } from '../domain/ledger.js';

const method = z.enum(GIFT_METHODS);
const amountMinor = z.int().nullable();
const note = z.string().nullable();

/** What a gift's seal opens to, checked, so a value written by an older build can't slip through. */
const giftContent = z.strictObject({
  giver: z.string(),
  method,
  amountMinor,
  note,
  writer: z.string().nullable(),
});

const givenContent = z.strictObject({ household: z.string(), method, amountMinor, note });

/**
 * Seals the ledger's words and numbers at rest (decision 954): who gave, how much, how, the note
 * and who wrote it, as one value bound to its row. A malformed `PAYOUT_SEAL_KEYS` throws here, at
 * boot, as `AccountSeal` does.
 */
@Injectable()
export class GiftSeal {
  readonly ring: SealKeyRing;

  constructor(env: EnvService) {
    this.ring = giftSealRing(env.get('BETTER_AUTH_SECRET'), env.get('PAYOUT_SEAL_KEYS'));
  }

  sealGift(content: GiftContent, bookingId: string, clientKey: string): string {
    return seal(this.ring, JSON.stringify(content), giftContext(bookingId, clientKey));
  }

  openGift(sealed: string, bookingId: string, clientKey: string): GiftContent {
    return giftContent.parse(
      JSON.parse(open(this.ring, sealed, giftContext(bookingId, clientKey))),
    );
  }

  sealGiven(content: GivenContent, ownerPhone: string): string {
    return seal(this.ring, JSON.stringify(content), givenContext(ownerPhone));
  }

  openGiven(sealed: string, ownerPhone: string): GivenContent {
    return givenContent.parse(JSON.parse(open(this.ring, sealed, givenContext(ownerPhone))));
  }
}
