import { Body, Controller, Header, HttpCode, Post } from '@nestjs/common';
import { ApiAcceptedResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  requestTicketLookupSchema,
  ticketLookupResultSchema,
  verifyTicketLookupSchema,
  type TicketLookupResult,
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { TICKET_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { TicketLookupService } from '../application/ticket-lookup.service.js';

class RequestTicketLookupDto extends createZodDto(requestTicketLookupSchema) {}
class VerifyTicketLookupDto extends createZodDto(verifyTicketLookupSchema) {}
class TicketLookupResultDto extends createZodDto(ticketLookupResultSchema) {}

/** Public, because guests have no accounts. The emailed code proves the address is theirs. */
@ApiTags('Orders')
@Throttle(TICKET_LOOKUP_LIMIT)
@Controller('ticket-lookups')
export class TicketLookupsController {
  constructor(private readonly lookups: TicketLookupService) {}

  @Post()
  @Public()
  @HttpCode(202)
  @ApiAcceptedResponse()
  request(@Body() body: RequestTicketLookupDto): Promise<void> {
    return this.lookups.request(body);
  }

  @Post('verify')
  @Public()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: TicketLookupResultDto })
  verify(@Body() body: VerifyTicketLookupDto): Promise<TicketLookupResult> {
    return this.lookups.verify(body);
  }
}
