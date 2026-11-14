import {
  doorFeeStatementQuerySchema,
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

import { KeptFromStaff, RequireAbility } from '#core/authorization/policy.js';

import { LedgerService } from '../application/ledger.service.js';

class LedgerSummaryDto extends createZodDto(ledgerSummarySchema) {}
class LedgerStatementDto extends createZodDto(ledgerStatementSchema) {}
class LedgerStatementQueryDto extends createZodDto(ledgerStatementQuerySchema) {}
class LedgerExportQueryDto extends createZodDto(ledgerExportQuerySchema) {}
class DoorFeeStatementQueryDto extends createZodDto(doorFeeStatementQuerySchema) {}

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
  @KeptFromStaff()
  @RequireAbility('read', 'PayoutAccount')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  export(@Query() { currency }: LedgerExportQueryDto): Promise<string> {
    return this.ledger.exportCsv(currency);
  }

  /** Every door sale's fee to Mela and when it was settled (decision 470). */
  @Get('door-fees')
  @KeptFromStaff()
  @RequireAbility('read', 'PayoutAccount')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  doorFees(@Query() { currency }: DoorFeeStatementQueryDto): Promise<string> {
    return this.ledger.doorFeeStatementCsv(currency);
  }
}
