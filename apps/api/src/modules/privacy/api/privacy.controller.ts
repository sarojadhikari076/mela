import { Body, Controller, Header, HttpCode, Post } from '@nestjs/common';
import { ApiAcceptedResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  buyerDataExportSchema,
  erasureResultSchema,
  requestBuyerDataSchema,
  verifyBuyerDataSchema,
  type BuyerDataExport,
  type ErasureResult,
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { TICKET_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { BuyerDataService } from '../application/buyer-data.service.js';
import { ErasureService } from '../application/erasure.service.js';

class RequestBuyerDataDto extends createZodDto(requestBuyerDataSchema) {}
class VerifyBuyerDataDto extends createZodDto(verifyBuyerDataSchema) {}
class BuyerDataExportDto extends createZodDto(buyerDataExportSchema) {}
class ErasureResultDto extends createZodDto(erasureResultSchema) {}

/**
 * Public, because buyers have no accounts. The emailed code proves the address is theirs, and each
 * route spends a code for its own purpose: one emailed to find tickets opens neither of these, and
 * one emailed to download a copy cannot erase anything.
 */
@ApiTags('Privacy')
@Throttle(TICKET_LOOKUP_LIMIT)
@Controller('buyer-data')
export class BuyerDataController {
  constructor(
    private readonly buyer: BuyerDataService,
    private readonly erasure: ErasureService,
  ) {}

  @Post()
  @Public()
  @HttpCode(202)
  @ApiAcceptedResponse()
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

  /** The irreversible half of doc 09. The code it spends was emailed for this and nothing else. */
  @Post('erasure')
  @Public()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: ErasureResultDto })
  erase(@Body() body: VerifyBuyerDataDto): Promise<ErasureResult> {
    return this.erasure.erase(body);
  }
}
