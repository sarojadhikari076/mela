import { Module } from '@nestjs/common';

import { OrdersModule } from '../orders/index.js';

import {
  OrderInvoiceController,
  OrganizationInvoiceController,
} from './api/invoices.controller.js';
import { InvoiceIssuer } from './application/invoice-issuer.js';
import { InvoicesService } from './application/invoices.service.js';
import { InvoicesRepository } from './infrastructure/invoices.repository.js';

/** Buyers' tax invoices for rupee orders (decision 468): issued as orders are paid, and read as PDFs. */
@Module({
  imports: [OrdersModule],
  controllers: [OrderInvoiceController, OrganizationInvoiceController],
  providers: [InvoiceIssuer, InvoicesRepository, InvoicesService],
  exports: [InvoiceIssuer],
})
export class InvoicesModule {}
