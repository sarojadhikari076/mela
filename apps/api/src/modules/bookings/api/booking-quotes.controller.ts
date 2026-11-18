import { bookingSchema, quoteInputSchema } from '@mela/contracts';
import type { BookingView } from '@mela/contracts';
import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireAbility, RequireLine } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { BookingQuotes } from '../application/booking-quotes.service.js';
import { QuoteAcceptance } from '../application/quote-acceptance.service.js';

class QuoteInputDto extends createZodDto(quoteInputSchema) {}
class BookingDto extends createZodDto(bookingSchema) {}

/**
 * A held booking's quote (doc 22, P1e): priced from the card, replacing the open one, and its link
 * texted to the family. Those who book make them (decision 671); the answer is the whole booking.
 */
@ApiTags('Bookings')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
@RequireLine('venue')
@Controller('organizations/:orgId/venue/bookings/:bookingId/quote')
export class BookingQuotesController {
  constructor(
    private readonly quotes: BookingQuotes,
    private readonly acceptance: QuoteAcceptance,
  ) {}

  @Post()
  @RequireAbility('write', 'Booking')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: BookingDto })
  quote(@Param('bookingId') bookingId: string, @Body() body: QuoteInputDto): Promise<BookingView> {
    return this.quotes.quote(bookingId, body);
  }

  @Post('text')
  @RequireAbility('write', 'Booking')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: BookingDto })
  text(@Param('bookingId') bookingId: string): Promise<BookingView> {
    return this.quotes.text(bookingId);
  }

  /** The family agreed in person, on paper or by word, recorded by staff (decision 736). */
  @Post('accept-in-person')
  @RequireAbility('write', 'Booking')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: BookingDto })
  acceptInPerson(@Param('bookingId') bookingId: string): Promise<BookingView> {
    return this.acceptance.acceptInPerson(bookingId);
  }
}
