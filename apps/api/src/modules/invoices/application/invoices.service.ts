import { isUuid, languageOf, type Language } from '@mela/contracts';
import { Injectable } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';

import { OrdersRepository, verifyOrder } from '../../orders/index.js';
import { InvoiceNotFoundError } from '../domain/invoice-errors.js';
import { renderInvoicePdf } from '../infrastructure/invoice-pdf.js';
import { InvoicesRepository } from '../infrastructure/invoices.repository.js';

export type InvoicePdf = { code: string; pdf: Buffer };

/** An order's invoice as a PDF (decision 468): for its buyer, by the order's signed link, or its organiser. */
@Injectable()
export class InvoicesService {
  constructor(
    private readonly invoices: InvoicesRepository,
    private readonly orders: OrdersRepository,
    private readonly env: EnvService,
    private readonly tenant: TenantContext,
  ) {}

  /** Nothing is read until the token matches, so a guessed code reaches nothing. */
  async forBuyer(
    code: string,
    token: string | undefined,
    language?: Language,
  ): Promise<InvoicePdf> {
    const order = await this.orders.findByCode(code);

    if (!order || !token || !verifyOrder(order.id, token, this.env.get('TICKET_SIGNING_SECRET'))) {
      throw new InvoiceNotFoundError();
    }

    return this.render(order.id, order.organizationId, language);
  }

  /**
   * The order is read through the tenant client first, which is what holds an event manager to
   * their own events: the invoice table carries no event to scope by.
   */
  async forOrganizer(orderId: string, language?: Language): Promise<InvoicePdf> {
    if (!isUuid(orderId) || !(await this.orders.findForOrganizer(orderId))) {
      throw new InvoiceNotFoundError();
    }

    return this.render(orderId, this.tenant.organizationId, language);
  }

  /** In the language asked for, or else the one the order was bought in. */
  private async render(
    orderId: string,
    organizationId: string,
    language: Language | undefined,
  ): Promise<InvoicePdf> {
    const invoice = await this.invoices.findForOrder(orderId, organizationId);

    if (!invoice) {
      throw new InvoiceNotFoundError();
    }

    const { order } = invoice;
    const pdf = await renderInvoicePdf({
      ...invoice,
      currency: invoice.currency.trim(),
      orderCode: order.code,
      eventName: order.event.name,
      lines: order.items.map(({ nameSnapshot, ...line }) => ({ name: nameSnapshot, ...line })),
      language: language ?? languageOf(order.language),
    });

    return { code: order.code, pdf };
  }
}
