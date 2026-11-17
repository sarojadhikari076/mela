import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import type { DocumentNumberRequest } from '../domain/document-series.js';

/** Any transaction that can run SQL: the root client's, or a tenant client's. */
export type NumberingTransaction = Pick<Prisma.TransactionClient, '$queryRaw'>;

/** `invoice_sequence`, owned by this module: the last number of each series (decision 720). */
@Injectable()
export class DocumentSequencesRepository {
  /**
   * One statement that takes the next number and locks its row until the caller's transaction
   * ends, so a second document of the same series waits for the first: if the first rolls back,
   * so does its number, and the next one takes it. That is what keeps the numbers without gaps.
   */
  async next(
    transaction: NumberingTransaction,
    { organizationId, series, fiscalYear }: DocumentNumberRequest,
  ): Promise<number> {
    const [row] = await transaction.$queryRaw<{ lastNumber: number }[]>`
      INSERT INTO invoice_sequence (organization_id, series, fiscal_year, last_number)
      VALUES (${organizationId}::uuid, ${series}::document_series, ${fiscalYear}, 1)
      ON CONFLICT (organization_id, series, fiscal_year)
      DO UPDATE SET last_number = invoice_sequence.last_number + 1
      RETURNING last_number AS "lastNumber"`;

    if (!row) {
      throw new Error('The document sequence returned no number');
    }

    return row.lastNumber;
  }
}
