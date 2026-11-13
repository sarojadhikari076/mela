import type { PhoneChannel } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { PrismaService } from '#core/database/prisma.service.js';

import { PHONE_CODE_ATTEMPTS, PHONE_CODES_PER_CHECKOUT } from '../domain/checkout-contact.js';

type SaveCodeArgs = {
  organizationId: string;
  id: string;
  phone: string;
  channel: PhoneChannel;
  codeHash: string;
  now: Date;
  expiresAt: Date;
  /** A code sent after this is too recent for another. */
  lastSentBefore: Date;
  /** Whether the message fee changes, so no payment may be attached. See `repricedBy`. */
  reprices: boolean;
};

type CheckoutRef = { organizationId: string; id: string; now: Date };

export type SpentAttempt = { codeHash: string; phone: string };

/**
 * The code that proves a buyer's number (decision 448). Each step is one statement, so two tabs
 * or a script can't send more codes or spend more guesses than the limits allow.
 */
@Injectable()
export class CheckoutPhoneRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * False when the checkout is closed, has had its three codes, or had one under a minute ago.
   * When it changes the message fee, like `savePromo` it needs no payment attached and starts a
   * new payment attempt; so does proving a number.
   * A different number loses its proof; the same one keeps it, so asking again changes nothing.
   */
  async saveCode({
    organizationId,
    id,
    phone,
    channel,
    codeHash,
    now,
    expiresAt,
    lastSentBefore,
    reprices,
  }: SaveCodeArgs): Promise<boolean> {
    const count = await this.prisma.$executeRaw`
      UPDATE "checkout"
      SET "phone_verified_at" = CASE WHEN "phone" = ${phone} THEN "phone_verified_at" END,
          "phone" = ${phone},
          "phone_channel" = ${channel},
          "phone_code_hash" = ${codeHash},
          "phone_code_expires_at" = ${expiresAt},
          "phone_code_attempts" = 0,
          "phone_codes_sent" = "phone_codes_sent" + 1,
          "phone_code_sent_at" = ${now},
          "payment_attempt" = "payment_attempt" + ${reprices ? 1 : 0},
          "updated_at" = ${now}
      WHERE "id" = ${id}::uuid
        AND "organization_id" = ${organizationId}::uuid
        AND "status" = 'OPEN'
        AND "expires_at" > ${now}
        AND (${!reprices} OR "payment_reference" IS NULL)
        AND "phone_codes_sent" < ${PHONE_CODES_PER_CHECKOUT}
        AND ("phone_code_sent_at" IS NULL OR "phone_code_sent_at" < ${lastSentBefore})
    `;

    return count > 0;
  }

  /**
   * Spends a guess before the code is compared, so parallel guesses can't share one. Null when
   * there is no live code or no guess left, which reads the same as a wrong code.
   */
  async spendAttempt({ organizationId, id, now }: CheckoutRef): Promise<SpentAttempt | null> {
    const rows = await this.prisma.$queryRaw<{ code_hash: string; phone: string }[]>`
      UPDATE "checkout"
      SET "phone_code_attempts" = "phone_code_attempts" + 1
      WHERE "id" = ${id}::uuid
        AND "organization_id" = ${organizationId}::uuid
        AND "status" = 'OPEN'
        AND "phone_code_hash" IS NOT NULL
        AND "phone_code_expires_at" > ${now}
        AND "phone_code_attempts" < ${PHONE_CODE_ATTEMPTS}
      RETURNING "phone_code_hash" AS code_hash, "phone"
    `;
    const [row] = rows;

    return row ? { codeHash: row.code_hash, phone: row.phone } : null;
  }

  /** Only while the code that was checked is still the live one, so a used code opens nothing. */
  async markVerified(
    { organizationId, id, now }: CheckoutRef,
    codeHash: string,
    reprices: boolean,
  ): Promise<boolean> {
    const { count } = await this.prisma.checkout.updateMany({
      where: {
        id,
        organizationId,
        phoneCodeHash: codeHash,
        ...(reprices ? { paymentReference: null } : {}),
      },
      data: {
        phoneVerifiedAt: now,
        phoneCodeHash: null,
        phoneCodeExpiresAt: null,
        ...(reprices ? { paymentAttempt: { increment: 1 } } : {}),
      },
    });

    return count > 0;
  }
}
