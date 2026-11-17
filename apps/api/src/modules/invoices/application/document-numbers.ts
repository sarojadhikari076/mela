import type { Prisma } from '@mela/db';
import { Injectable } from '@nestjs/common';

import type { DocumentNumberRequest } from '../domain/document-series.js';
import { DocumentSequencesRepository } from '../infrastructure/document-sequences.repository.js';

/**
 * Numbers an organisation's documents without gaps, each series from 1 in every Nepali fiscal year
 * (decisions 468 and 720). Call it in the transaction that issues the document, and as late in it
 * as it can be: the series' row stays locked until that transaction commits, so a document and
 * its number exist together or not at all, and the next document of the series waits until then.
 */
@Injectable()
export class DocumentNumbers {
  constructor(private readonly sequences: DocumentSequencesRepository) {}

  next(transaction: Prisma.TransactionClient, request: DocumentNumberRequest): Promise<number> {
    return this.sequences.next(transaction, request);
  }
}
