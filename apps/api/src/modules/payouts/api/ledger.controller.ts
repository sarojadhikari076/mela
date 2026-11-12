import {
  ledgerExportQuerySchema,
  ledgerStatementQuerySchema,
  ledgerStatementSchema,
  ledgerSummarySchema,
  type LedgerStatement,
  type LedgerSummary,
} from '@mela/contracts';
import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiParam, ApiProduces, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireAbility } from '#core/authorization/policy.js';

import { LedgerService } from '../application/ledger.service.js';

class LedgerSummaryDto extends createZodDto(ledgerSummarySchema) {}
class LedgerStatementDto extends createZodDto(ledgerStatementSchema) {}
class LedgerStatementQueryDto extends createZodDto(ledgerStatementQuerySchema) {}
class LedgerExportQueryDto extends createZodDto(ledgerExportQuerySchema) {}

/**
 * What Mela owes the organiser and is owed by them (decision 463). Read by whoever may read the
 * organisation's payout account: the owner, admins and finance.
 */
@ApiTags('Payouts')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@Controller('organizations/:orgId/ledger')
export class LedgerController {
  constructor(private readonly ledger: LedgerService) {}

  /** One balance per currency, with what is held and what Mela is owed for door sales. */
  @Get()
  @RequireAbility('read', 'PayoutAccount')
  @ZodResponse({ type: LedgerSummaryDto })
  summary(): Promise<LedgerSummary> {
    return this.ledger.summary();
  }

  @Get('entries')
  @RequireAbility('read', 'PayoutAccount')
  @ZodResponse({ type: LedgerStatementDto })
  statement(@Query() query: LedgerStatementQueryDto): Promise<LedgerStatement> {
    return this.ledger.statement(query);
  }

  @Get('export')
  @RequireAbility('read', 'PayoutAccount')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  export(@Query() { currency }: LedgerExportQueryDto): Promise<string> {
    return this.ledger.exportCsv(currency);
  }
}
