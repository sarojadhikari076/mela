import {
  confirmGuestImportSchema,
  guestImportPreviewSchema,
  guestImportRequestSchema,
  guestImportResultSchema,
  guestInputSchema,
  guestListSchema,
  guestSchema,
  guestUpdateSchema,
  listGuestsQuerySchema,
} from '@mela/contracts';
import type { GuestImportPreview, GuestImportResult, GuestList, GuestView } from '@mela/contracts';
import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiHeader,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiParam,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { KeptFromStaff, RequireAbility, RequireFeature } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { GUEST_IMPORT_LIMIT, GUEST_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { GuestImportsService } from '../application/guest-imports.service.js';
import { GuestsService } from '../application/guests.service.js';

class GuestInputDto extends createZodDto(guestInputSchema) {}
class GuestUpdateDto extends createZodDto(guestUpdateSchema) {}
class GuestDto extends createZodDto(guestSchema) {}
class GuestListDto extends createZodDto(guestListSchema) {}
class ListGuestsQueryDto extends createZodDto(listGuestsQuerySchema) {}
class GuestImportRequestDto extends createZodDto(guestImportRequestSchema) {}
class ConfirmGuestImportDto extends createZodDto(confirmGuestImportSchema) {}
class GuestImportPreviewDto extends createZodDto(guestImportPreviewSchema) {}
class GuestImportResultDto extends createZodDto(guestImportResultSchema) {}

@ApiTags('Guests')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@RequireFeature('guestLists')
@Controller('organizations/:orgId/events/:eventId/guests')
export class GuestsController {
  constructor(
    private readonly guests: GuestsService,
    private readonly imports: GuestImportsService,
  ) {}

  @Get()
  @RequireAbility('read', 'Guest')
  @ZodResponse({ type: GuestListDto })
  list(@Param('eventId') eventId: string, @Query() query: ListGuestsQueryDto): Promise<GuestList> {
    return this.guests.list(eventId, query);
  }

  @Get('export')
  @KeptFromStaff()
  @RequireAbility('read', 'Guest')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  exportGuests(@Param('eventId') eventId: string): Promise<string> {
    return this.guests.exportCsv(eventId);
  }

  @Get('template')
  @KeptFromStaff()
  @RequireAbility('write', 'Guest')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  template(@Param('eventId') eventId: string): Promise<string> {
    return this.imports.template(eventId);
  }

  @Post()
  @Throttle(GUEST_LIMIT)
  @RequireAbility('write', 'Guest')
  @ZodResponse({ status: 201, type: GuestDto })
  @ApiProblems('conflict', 'tooManyRequests')
  create(@Param('eventId') eventId: string, @Body() body: GuestInputDto): Promise<GuestView> {
    return this.guests.add(eventId, body);
  }

  @Post('imports/preview')
  @RequireAbility('write', 'Guest')
  @HttpCode(200)
  @ZodResponse({ type: GuestImportPreviewDto })
  @ApiProblems('conflict')
  preview(
    @Param('eventId') eventId: string,
    @Body() body: GuestImportRequestDto,
  ): Promise<GuestImportPreview> {
    return this.imports.preview(eventId, body);
  }

  @Post('imports')
  @Throttle(GUEST_IMPORT_LIMIT)
  @RequireAbility('write', 'Guest')
  @ZodResponse({ status: 201, type: GuestImportResultDto })
  @ApiProblems('conflict', 'unprocessable', 'tooManyRequests')
  confirmImport(
    @Param('eventId') eventId: string,
    @Body() body: ConfirmGuestImportDto,
  ): Promise<GuestImportResult> {
    return this.imports.confirmImport(eventId, body);
  }

  @Patch(':guestId')
  @RequireAbility('write', 'Guest')
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being edited' })
  @ZodResponse({ type: GuestDto })
  @ApiProblems('conflict', 'preconditionRequired')
  update(
    @Param('eventId') eventId: string,
    @Param('guestId') guestId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: GuestUpdateDto,
  ): Promise<GuestView> {
    return this.guests.update(eventId, guestId, ifMatch, body);
  }

  @Post(':guestId/revoke')
  @RequireAbility('write', 'Guest')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('conflict')
  revoke(@Param('eventId') eventId: string, @Param('guestId') guestId: string): Promise<void> {
    return this.guests.revoke(eventId, guestId);
  }
}
