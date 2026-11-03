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
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiParam,
  ApiProduces,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  confirmGuestImportSchema,
  GUEST_EDITOR_ROLES,
  GUEST_READER_ROLES,
  guestImportPreviewSchema,
  guestImportRequestSchema,
  guestImportResultSchema,
  guestInputSchema,
  guestListSchema,
  guestSchema,
  guestUpdateSchema,
  listGuestsQuerySchema,
  problemSchema,
} from '@ticketpulse/contracts';
import type {
  GuestImportPreview,
  GuestImportResult,
  GuestList,
  GuestView,
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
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
class GuestProblemDto extends createZodDto(problemSchema) {}

@ApiTags('Guests')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: GuestProblemDto.Output })
@ApiForbiddenResponse({ type: GuestProblemDto.Output })
@ApiNotFoundResponse({ type: GuestProblemDto.Output })
@Controller('organizations/:orgId/events/:eventId/guests')
export class GuestsController {
  constructor(private readonly guests: GuestsService) {}

  @Get()
  @RequireRole(...GUEST_READER_ROLES)
  @ZodResponse({ type: GuestListDto })
  list(@Param('eventId') eventId: string, @Query() query: ListGuestsQueryDto): Promise<GuestList> {
    return this.guests.list(eventId, query);
  }

  @Get('export')
  @RequireRole(...GUEST_READER_ROLES)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  exportGuests(@Param('eventId') eventId: string): Promise<string> {
    return this.guests.exportCsv(eventId);
  }

  @Get('template')
  @RequireRole(...GUEST_EDITOR_ROLES)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  template(@Param('eventId') eventId: string): Promise<string> {
    return this.guests.template(eventId);
  }

  @Post()
  @RequireRole(...GUEST_EDITOR_ROLES)
  @ZodResponse({ status: 201, type: GuestDto })
  @ApiConflictResponse({ type: GuestProblemDto.Output })
  create(@Param('eventId') eventId: string, @Body() body: GuestInputDto): Promise<GuestView> {
    return this.guests.add(eventId, body);
  }

  @Post('imports/preview')
  @RequireRole(...GUEST_EDITOR_ROLES)
  @HttpCode(200)
  @ZodResponse({ type: GuestImportPreviewDto })
  @ApiConflictResponse({ type: GuestProblemDto.Output })
  preview(
    @Param('eventId') eventId: string,
    @Body() body: GuestImportRequestDto,
  ): Promise<GuestImportPreview> {
    return this.guests.preview(eventId, body);
  }

  @Post('imports')
  @RequireRole(...GUEST_EDITOR_ROLES)
  @ZodResponse({ status: 201, type: GuestImportResultDto })
  @ApiConflictResponse({ type: GuestProblemDto.Output })
  @ApiResponse({ status: 422, type: GuestProblemDto.Output })
  confirmImport(
    @Param('eventId') eventId: string,
    @Body() body: ConfirmGuestImportDto,
  ): Promise<GuestImportResult> {
    return this.guests.confirmImport(eventId, body);
  }

  @Patch(':guestId')
  @RequireRole(...GUEST_EDITOR_ROLES)
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being edited' })
  @ZodResponse({ type: GuestDto })
  @ApiConflictResponse({ type: GuestProblemDto.Output })
  @ApiResponse({ status: 428, type: GuestProblemDto.Output })
  update(
    @Param('eventId') eventId: string,
    @Param('guestId') guestId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: GuestUpdateDto,
  ): Promise<GuestView> {
    return this.guests.update(eventId, guestId, ifMatch, body);
  }

  @Post(':guestId/revoke')
  @RequireRole(...GUEST_EDITOR_ROLES)
  @HttpCode(204)
  @ApiConflictResponse({ type: GuestProblemDto.Output })
  revoke(@Param('eventId') eventId: string, @Param('guestId') guestId: string): Promise<void> {
    return this.guests.revoke(eventId, guestId);
  }
}
