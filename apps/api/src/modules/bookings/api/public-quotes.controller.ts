import { publicQuoteSchema, quoteCodeSchema, type PublicQuote } from '@mela/contracts';
import { Body, Controller, Get, Header, Headers, HttpCode, Param, Post } from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { PHONE_CODE_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { QuoteAcceptance } from '../application/quote-acceptance.service.js';

/** The link's token, sent by the family's browser from the page's fragment, never in a URL. */
const TOKEN_HEADER = 'x-quote-token';

class PublicQuoteDto extends createZodDto(publicQuoteSchema) {}
class QuoteCodeDto extends createZodDto(quoteCodeSchema) {}

/**
 * A family's quote, by its link (doc 22, P1e; decision 701). Public, because families have no
 * accounts: the signed token is their whole authority, and the SMS code to the booking's number
 * is what accepts. Throttled like every phone code (decision 455).
 */
@ApiTags('Bookings')
@ApiHeader({ name: TOKEN_HEADER, required: true })
@ApiProblems('notFound')
@Controller('booking-quotes/:quoteId')
export class PublicQuotesController {
  constructor(private readonly acceptance: QuoteAcceptance) {}

  @Get()
  @Public()
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: PublicQuoteDto })
  view(
    @Param('quoteId') quoteId: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
  ): Promise<PublicQuote> {
    return this.acceptance.view(quoteId, token);
  }

  @Post('code')
  @Public()
  @Throttle(PHONE_CODE_LIMIT)
  @HttpCode(200)
  @ZodResponse({ status: 200, type: PublicQuoteDto })
  @ApiProblems('conflict', 'tooManyRequests', 'unavailable')
  requestCode(
    @Param('quoteId') quoteId: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
  ): Promise<PublicQuote> {
    return this.acceptance.requestCode(quoteId, token);
  }

  @Post('accept')
  @Public()
  @Throttle(PHONE_CODE_LIMIT)
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ status: 200, type: PublicQuoteDto })
  @ApiProblems('conflict', 'unprocessable', 'tooManyRequests')
  accept(
    @Param('quoteId') quoteId: string,
    @Headers(TOKEN_HEADER) token: string | undefined,
    @Body() { code }: QuoteCodeDto,
  ): Promise<PublicQuote> {
    return this.acceptance.accept(quoteId, token, code);
  }
}
