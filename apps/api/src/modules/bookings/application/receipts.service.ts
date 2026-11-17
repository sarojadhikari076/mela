import type { Language, PublicReceipt } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { ReceiptNotFoundError } from '../domain/payment-errors.js';
import { verifyReceipt } from '../domain/receipt-token.js';
import { receiptDocument } from '../domain/receipt.js';
import { ReceiptsRepository } from '../infrastructure/receipts.repository.js';

import { ReceiptLinks } from './receipt-links.js';

/**
 * The receipt a family opens from its link (decisions 723 and 725), in their language, as it was
 * issued and with any void across the top. A wrong key and a missing receipt are one 404.
 */
@Injectable()
export class Receipts {
  constructor(
    private readonly receipts: ReceiptsRepository,
    private readonly links: ReceiptLinks,
  ) {}

  async read(id: string, token: string | undefined, language: Language): Promise<PublicReceipt> {
    const receipt =
      token && verifyReceipt(id, token, this.links.secret()) ? await this.receipts.find(id) : null;

    if (!receipt) {
      throw new ReceiptNotFoundError();
    }

    return receiptDocument(
      {
        ...receipt.facts,
        receivedAt: receipt.issuedAt,
        voided:
          receipt.voidedAt && receipt.voidReason
            ? { at: receipt.voidedAt, reason: receipt.voidReason }
            : null,
      },
      language,
    );
  }
}
