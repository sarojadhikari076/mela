import {
  allocationListSchema,
  boxOfficeEventListSchema,
  boxOfficeReportSchema,
  boxOfficeSaleInputSchema,
  boxOfficeSaleSchema,
  setAllocationsSchema,
  type AllocationList,
  type BoxOfficeEventList,
  type BoxOfficeReport,
  type BoxOfficeSale,
} from '@mela/contracts';
import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireAbility, RequireFeature } from '#core/authorization/policy.js';

import { AllocationsService } from '../application/allocations.service.js';
import { BoxOfficeEvents } from '../application/box-office-events.service.js';
import { BoxOfficeReports } from '../application/box-office-reports.service.js';
import { BoxOfficeSales } from '../application/box-office-sales.service.js';

class BoxOfficeEventListDto extends createZodDto(boxOfficeEventListSchema) {}
class BoxOfficeSaleInputDto extends createZodDto(boxOfficeSaleInputSchema) {}
class BoxOfficeSaleDto extends createZodDto(boxOfficeSaleSchema) {}
class BoxOfficeReportDto extends createZodDto(boxOfficeReportSchema) {}
class AllocationListDto extends createZodDto(allocationListSchema) {}
class SetAllocationsDto extends createZodDto(setAllocationsSchema) {}

/**
 * Selling at the gate, at a counter and through outlets (doc 07, "Box office"). The door app
 * sells and reads its own takings; the dashboard sets places aside and reads everyone's.
 */
@ApiTags('Box office')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
// Decision 498: the whole box office, sales and places set aside alike, while Mela has it on.
@RequireFeature('boxOffice')
@Controller('organizations/:orgId')
export class BoxOfficeController {
  constructor(
    private readonly events: BoxOfficeEvents,
    private readonly sales: BoxOfficeSales,
    private readonly reports: BoxOfficeReports,
    private readonly allocations: AllocationsService,
  ) {}

  /** The events this member can sell at, with what they can sell at each. */
  @Get('box-office/events')
  @RequireAbility('read', 'BoxOffice')
  @ZodResponse({ type: BoxOfficeEventListDto })
  listEvents(): Promise<BoxOfficeEventList> {
    return this.events.list();
  }

  /** A sale. The same key answers with the same sale, so a retry never sells twice. */
  @Post('events/:eventId/box-office/sales')
  @RequireAbility('write', 'BoxOffice')
  @ZodResponse({ type: BoxOfficeSaleDto, status: 201 })
  sell(
    @Param('eventId') eventId: string,
    @Body() body: BoxOfficeSaleInputDto,
  ): Promise<BoxOfficeSale> {
    return this.sales.sell(eventId, body);
  }

  /** Every seller's takings for a manager or finance, and one's own for anyone else. */
  @Get('events/:eventId/box-office/report')
  @RequireAbility('read', 'BoxOffice')
  @ZodResponse({ type: BoxOfficeReportDto })
  report(@Param('eventId') eventId: string): Promise<BoxOfficeReport> {
    return this.reports.forEvent(eventId);
  }

  @Get('events/:eventId/allocations')
  @RequireAbility('read', 'Allocation')
  @ZodResponse({ type: AllocationListDto })
  listAllocations(@Param('eventId') eventId: string): Promise<AllocationList> {
    return this.allocations.list(eventId);
  }

  /** Sets how many one member may sell of one ticket, setting places aside or handing them back. */
  @Put('events/:eventId/allocations')
  @RequireAbility('write', 'Allocation')
  @ZodResponse({ type: AllocationListDto })
  setAllocations(
    @Param('eventId') eventId: string,
    @Body() body: SetAllocationsDto,
  ): Promise<AllocationList> {
    return this.allocations.set(eventId, body);
  }
}
