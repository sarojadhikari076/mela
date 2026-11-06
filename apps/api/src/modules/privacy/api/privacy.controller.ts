import { Body, Controller, Header, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  buyerDataExportSchema,
  requestBuyerDataSchema,
  verifyBuyerDataSchema,
  type BuyerDataExport,
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { TICKET_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { BuyerDataService } from '../application/buyer-data.service.js';

class RequestBuyerDataDto extends createZodDto(requestBuyerDataSchema) {}
class VerifyBuyerDataDto extends createZodDto(verifyBuyerDataSchema) {}
class BuyerDataExportDto extends createZodDto(buyerDataExportSchema) {}

/**
 * Public, because buyers have no accounts. The emailed code proves the address is theirs, and it
 * is spent for the `privacy` purpose, so a code emailed to find tickets will not open this.
 */
@ApiTags('Privacy')
@Throttle(TICKET_LOOKUP_LIMIT)
@Controller('buyer-data')
export class BuyerDataController {
  constructor(private readonly buyer: BuyerDataService) {}

  @Post()
  @Public()
  @HttpCode(202)
  request(@Body() body: RequestBuyerDataDto): Promise<void> {
    return this.buyer.request(body);
  }

  @Post('export')
  @Public()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: BuyerDataExportDto })
  exportFor(@Body() body: VerifyBuyerDataDto): Promise<BuyerDataExport> {
    return this.buyer.exportFor(body);
  }
}
