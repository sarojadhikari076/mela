import { Module } from '@nestjs/common';

import { InvoiceIssuer } from './application/invoice-issuer.js';
import { InvoicesRepository } from './infrastructure/invoices.repository.js';

/**
 * Issuing invoices, with no controllers, for the worker: reconciliation completes orders there,
 * and an order completed there is invoiced as one completed online is.
 */
@Module({
  providers: [InvoiceIssuer, InvoicesRepository],
  exports: [InvoiceIssuer],
})
export class InvoicesWorkerModule {}
