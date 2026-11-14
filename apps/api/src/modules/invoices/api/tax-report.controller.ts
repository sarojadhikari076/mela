import {
  entertainmentTaxQuerySchema,
  entertainmentTaxReportSchema,
  type EntertainmentTaxReport,
} from '@mela/contracts';
import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiParam, ApiProduces, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { KeptFromStaff, RequireAbility } from '#core/authorization/policy.js';

import { EntertainmentTaxService } from '../application/entertainment-tax.service.js';

class EntertainmentTaxQueryDto extends createZodDto(entertainmentTaxQuerySchema) {}
class EntertainmentTaxReportDto extends createZodDto(entertainmentTaxReportSchema) {}

/** Tax figures are for those who see the organisation's VAT: owners, admins and finance. */
@ApiTags('Reports')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@Controller('organizations/:orgId/tax/entertainment')
export class TaxReportController {
  constructor(private readonly tax: EntertainmentTaxService) {}

  @Get()
  @RequireAbility('read', 'VatSettings')
  @ZodResponse({ type: EntertainmentTaxReportDto })
  report(@Query() query: EntertainmentTaxQueryDto): Promise<EntertainmentTaxReport> {
    return this.tax.report(query);
  }

  @Get('export')
  @KeptFromStaff()
  @RequireAbility('read', 'VatSettings')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  export(@Query() query: EntertainmentTaxQueryDto): Promise<string> {
    return this.tax.exportCsv(query);
  }
}
