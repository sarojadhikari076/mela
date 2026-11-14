import { invoicePdfQuerySchema } from '@mela/contracts';
import { Controller, Get, Header, Headers, Param, Query, StreamableFile } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiHeader,
  ApiOkResponse,
  ApiParam,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto } from 'nestjs-zod';

import { KeptFromStaff, Public, RequireAbility } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { ORDER_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { InvoicesService, type InvoicePdf } from '../application/invoices.service.js';

const TOKEN_HEADER = 'x-order-token';
const PDF = 'application/pdf';

class InvoicePdfQueryDto extends createZodDto(invoicePdfQuerySchema) {}

function asPdf({ code, pdf }: InvoicePdf): StreamableFile {
  return new StreamableFile(pdf, {
    type: PDF,
    disposition: `attachment; filename="invoice-${code}.pdf"`,
  });
}

/** The buyer's, by the same signed link as their tickets (decision 468). */
@ApiTags('Orders')
@ApiProblems('notFound')
@Throttle(ORDER_LOOKUP_LIMIT)
@Controller('orders')
export class OrderInvoiceController {
  constructor(private readonly invoices: InvoicesService) {}

  @Get(':code/invoice.pdf')
  @Public()
  @Header('Cache-Control', 'no-store')
  @ApiHeader({ name: TOKEN_HEADER, required: true })
  @ApiProduces(PDF)
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  async pdf(
    @Param('code') code: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
    @Query() { language }: InvoicePdfQueryDto,
  ): Promise<StreamableFile> {
    return asPdf(await this.invoices.forBuyer(code, token, language));
  }
}

/** The organiser's copy, for anyone who reads its orders. */
@ApiTags('Orders')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('notFound')
@Controller('organizations/:orgId/orders')
export class OrganizationInvoiceController {
  constructor(private readonly invoices: InvoicesService) {}

  @Get(':orderId/invoice.pdf')
  @KeptFromStaff()
  @RequireAbility('read', 'Order')
  @Header('Cache-Control', 'no-store')
  @ApiProduces(PDF)
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  async pdf(
    @Param('orderId') orderId: string,
    @Query() { language }: InvoicePdfQueryDto,
  ): Promise<StreamableFile> {
    return asPdf(await this.invoices.forOrganizer(orderId, language));
  }
}
