import {
  functionSheetDayQuerySchema,
  functionSheetDaySchema,
  functionSheetPdfQuerySchema,
  functionSheetSchema,
  type FunctionSheet,
  type FunctionSheetDay,
} from '@mela/contracts';
import { Controller, Get, Header, Param, Query, StreamableFile } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiParam, ApiProduces, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { KeptFromStaff, RequireAbility, RequireLine } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { FunctionSheets } from '../application/function-sheets.service.js';
import { functionSheetPdf } from '../infrastructure/function-sheet-pdf.js';

const PDF = 'application/pdf';

class FunctionSheetDto extends createZodDto(functionSheetSchema) {}
class FunctionSheetDayDto extends createZodDto(functionSheetDaySchema) {}
class FunctionSheetDayQueryDto extends createZodDto(functionSheetDayQuerySchema) {}
class FunctionSheetPdfQueryDto extends createZodDto(functionSheetPdfQuerySchema) {}

/**
 * The function sheet (doc 22, P1h; decision 680): one booking's, a day's, and the kitchen's printed
 * copy. Read by everyone who works a function, door staff included (`read FunctionSheet`); what
 * each reader sees of the family's number and the money is the service's.
 */
@ApiTags('Bookings')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@RequireLine('venue')
@Controller('organizations/:orgId/venue')
export class FunctionSheetsController {
  constructor(private readonly sheets: FunctionSheets) {}

  @Get('function-sheets')
  @RequireAbility('read', 'FunctionSheet')
  @ZodResponse({ type: FunctionSheetDayDto })
  day(@Query() { date, to }: FunctionSheetDayQueryDto): Promise<FunctionSheetDay> {
    return this.sheets.day(date, to);
  }

  @Get('bookings/:bookingId/function-sheet')
  @RequireAbility('read', 'FunctionSheet')
  @ApiProblems('conflict')
  @ZodResponse({ type: FunctionSheetDto })
  one(@Param('bookingId') bookingId: string): Promise<FunctionSheet> {
    return this.sheets.one(bookingId);
  }

  /**
   * The kitchen's copy, printed and pinned up: no money on it, whoever prints it. A file, so kept
   * from platform staff viewing as the venue, as every file is.
   */
  @Get('bookings/:bookingId/function-sheet.pdf')
  @KeptFromStaff()
  @RequireAbility('read', 'FunctionSheet')
  @ApiProblems('conflict')
  @Header('Cache-Control', 'no-store')
  @ApiProduces(PDF)
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  async pdf(
    @Param('bookingId') bookingId: string,
    @Query() { language }: FunctionSheetPdfQueryDto,
  ): Promise<StreamableFile> {
    const sheet = await this.sheets.kitchenCopy(bookingId);

    return new StreamableFile(await functionSheetPdf(sheet, language), {
      type: PDF,
      disposition: `inline; filename="function-sheet-${sheet.date}.pdf"`,
    });
  }
}
