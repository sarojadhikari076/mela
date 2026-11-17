import { Module } from '@nestjs/common';

import { DocumentNumbers } from './application/document-numbers.js';
import { InvoiceIssuer } from './application/invoice-issuer.js';
import { DocumentSequencesRepository } from './infrastructure/document-sequences.repository.js';
import { InvoicesRepository } from './infrastructure/invoices.repository.js';

/**
 * Issuing invoices, with no controllers, for the worker: reconciliation completes orders there,
 * and an order completed there is invoiced as one completed online is.
 */
@Module({
  providers: [DocumentNumbers, DocumentSequencesRepository, InvoiceIssuer, InvoicesRepository],
  exports: [DocumentNumbers, InvoiceIssuer],
})
export class InvoicesWorkerModule {}
