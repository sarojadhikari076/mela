import { storefrontPath, type Language } from '@mela/contracts';
import { formatMoney, LANGUAGE_LOCALES } from '@mela/i18n';
import { Injectable, Logger } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { reportProblem } from '#core/errors/report-problem.js';

import { BookingMessages } from '../../messaging/index.js';
import { LimitReachedError } from '../../platform-settings/index.js';
import { signReceipt } from '../domain/receipt-token.js';

const SECURE_SCHEME = 'https://';

/** A receipt just issued, to text its family. */
export type IssuedReceipt = {
  organizationId: string;
  bookingId: string;
  receiptId: string;
  venueName: string;
  amountMinor: number;
  currency: string;
};

/**
 * The family's link to a receipt, and the SMS that carries it (decisions 721 and 725). The link
 * opens the receipt on the storefront in Nepali, with its key after the `#`. The text goes once per
 * receipt, by its key, after the payment has committed; if it can't go, the receipt stands and the
 * venue can share the link itself.
 */
@Injectable()
export class ReceiptLinks {
  private readonly logger = new Logger(ReceiptLinks.name);

  constructor(
    private readonly env: EnvService,
    private readonly messages: BookingMessages,
  ) {}

  linkFor(receiptId: string, language: Language = 'ne'): string {
    const path = storefrontPath(language, `/receipts/${receiptId}`);

    return `${this.env.get('WEB_URL')}${path}#${signReceipt(receiptId, this.secret())}`;
  }

  async text(receipt: IssuedReceipt, phone: string | null): Promise<void> {
    if (!phone) {
      return;
    }

    const link = this.linkFor(receipt.receiptId);
    const amount = formatMoney(
      { amountMinor: receipt.amountMinor, currency: receipt.currency },
      LANGUAGE_LOCALES.ne,
    );

    try {
      await this.messages.send({
        organizationId: receipt.organizationId,
        bookingId: receipt.bookingId,
        purpose: 'RECEIPT',
        key: `receipt:${receipt.receiptId}`,
        to: phone,
        text: `${receipt.venueName}: ${amount} बुझियो। रसिद: ${link.startsWith(SECURE_SCHEME) ? link.slice(SECURE_SCHEME.length) : link}`,
        tag: 'receipt',
      });
    } catch (error) {
      if (error instanceof LimitReachedError) {
        this.logger.warn({ bookingId: receipt.bookingId }, 'No texts left today for a receipt');

        return;
      }

      reportProblem(
        this.logger,
        { err: error, bookingId: receipt.bookingId },
        'A receipt’s text failed',
      );
    }
  }

  secret(): string {
    return this.env.get('TICKET_SIGNING_SECRET');
  }
}
