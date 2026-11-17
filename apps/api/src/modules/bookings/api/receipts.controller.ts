import { publicReceiptSchema, receiptQuerySchema, type PublicReceipt } from '@mela/contracts';
import { Controller, Get, Header, Headers, Param, Query } from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { ORDER_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { Receipts } from '../application/receipts.service.js';

const TOKEN_HEADER = 'x-receipt-token';

class ReceiptQueryDto extends createZodDto(receiptQuerySchema) {}
class PublicReceiptDto extends createZodDto(publicReceiptSchema) {}

/** The receipt a family opens from its link, by the key after its `#` (decision 725). */
@ApiTags('Receipts')
@ApiProblems('notFound')
@Throttle(ORDER_LOOKUP_LIMIT)
@Controller('receipts')
export class ReceiptsController {
  constructor(private readonly receipts: Receipts) {}

  @Get(':receiptId')
  @Public()
  @Header('Cache-Control', 'no-store')
  @ApiHeader({ name: TOKEN_HEADER, required: true })
  @ZodResponse({ type: PublicReceiptDto })
  read(
    @Param('receiptId') receiptId: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
    @Query() { language }: ReceiptQueryDto,
  ): Promise<PublicReceipt> {
    return this.receipts.read(receiptId, token, language ?? 'ne');
  }
}
