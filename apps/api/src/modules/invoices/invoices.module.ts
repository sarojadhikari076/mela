import { Module } from '@nestjs/common';

import { OrdersModule } from '../orders/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';

import {
  OrderInvoiceController,
  OrganizationInvoiceController,
} from './api/invoices.controller.js';
import { TaxReportController } from './api/tax-report.controller.js';
import { DocumentNumbers } from './application/document-numbers.js';
import {
  EntertainmentTaxDefault,
  SettingsEntertainmentTax,
} from './application/entertainment-tax-default.js';
import { EntertainmentTaxService } from './application/entertainment-tax.service.js';
import { InvoiceIssuer } from './application/invoice-issuer.js';
import { InvoicesService } from './application/invoices.service.js';
import { DocumentSequencesRepository } from './infrastructure/document-sequences.repository.js';
import { InvoicesRepository } from './infrastructure/invoices.repository.js';
import { TaxReportRepository } from './infrastructure/tax-report.repository.js';

/**
 * Nepal's tax on what organisers sell: buyers' invoices for rupee orders (decision 468), issued as
 * orders are paid and read as PDFs, and the entertainment-tax report (469). It also numbers every
 * document an organisation issues, each on its own series, a venue's receipts included (720).
 */
@Module({
  imports: [OrdersModule, PlatformSettingsModule],
  controllers: [OrderInvoiceController, OrganizationInvoiceController, TaxReportController],
  providers: [
    { provide: EntertainmentTaxDefault, useClass: SettingsEntertainmentTax },
    DocumentNumbers,
    DocumentSequencesRepository,
    EntertainmentTaxService,
    InvoiceIssuer,
    InvoicesRepository,
    InvoicesService,
    TaxReportRepository,
  ],
  exports: [DocumentNumbers, InvoiceIssuer],
})
export class InvoicesModule {}
