import { forwardBookSchema, type ForwardBook } from '@mela/contracts';
import { Controller, Get } from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireAbility, RequireLine } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { ForwardBookService } from '../application/forward-book.service.js';

class ForwardBookDto extends createZodDto(forwardBookSchema) {}

/**
 * A venue's home, the forward book (doc 22, P1h; decision 679). Everyone on the venue's side reads
 * it, as they read the calendar; an organisation that offers no venue has none.
 */
@ApiTags('Bookings')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@RequireLine('venue')
@Controller('organizations/:orgId/venue')
export class ForwardBookController {
  constructor(private readonly book: ForwardBookService) {}

  @Get('forward-book')
  @RequireAbility('read', 'Booking')
  @ZodResponse({ type: ForwardBookDto })
  read(): Promise<ForwardBook> {
    return this.book.read();
  }
}
