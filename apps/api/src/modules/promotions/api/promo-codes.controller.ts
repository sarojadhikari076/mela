import {
  Body,
  Controller,
  Delete,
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
  EVENT_EDITOR_ROLES,
  exportPromoCodesQuerySchema,
  listPromoCodesQuerySchema,
  ORGANIZATION_ROLES,
  problemSchema,
  promoBatchInputSchema,
  promoBatchListSchema,
  promoBatchResultSchema,
  promoBatchStatusSchema,
  promoCodeInputSchema,
  promoCodeListSchema,
  promoCodeSchema,
} from '@ticketpulse/contracts';
import type {
  PromoBatchList,
  PromoBatchResult,
  PromoCodeList,
  PromoCodeView,
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { PromoCodesService } from '../application/promo-codes.service.js';

class PromoCodeInputDto extends createZodDto(promoCodeInputSchema) {}
class PromoCodeDto extends createZodDto(promoCodeSchema) {}
class PromoCodeListDto extends createZodDto(promoCodeListSchema) {}
class ListPromoCodesQueryDto extends createZodDto(listPromoCodesQuerySchema) {}
class ExportPromoCodesQueryDto extends createZodDto(exportPromoCodesQuerySchema) {}
class PromoBatchInputDto extends createZodDto(promoBatchInputSchema) {}
class PromoBatchResultDto extends createZodDto(promoBatchResultSchema) {}
class PromoBatchListDto extends createZodDto(promoBatchListSchema) {}
class PromoBatchStatusDto extends createZodDto(promoBatchStatusSchema) {}
class PromoProblemDto extends createZodDto(problemSchema) {}

/** A code is worth money to anyone who reads it, and the door has no use for them. */
const CAN_READ_CODES = ORGANIZATION_ROLES.filter((role) => role !== 'door_staff');

@ApiTags('Promotions')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: PromoProblemDto.Output })
@ApiForbiddenResponse({ type: PromoProblemDto.Output })
@ApiNotFoundResponse({ type: PromoProblemDto.Output })
@Controller('organizations/:orgId/events/:eventId/promo-codes')
export class PromoCodesController {
  constructor(private readonly codes: PromoCodesService) {}

  @Get()
  @RequireRole(...CAN_READ_CODES)
  @ZodResponse({ type: PromoCodeListDto })
  list(
    @Param('eventId') eventId: string,
    @Query() query: ListPromoCodesQueryDto,
  ): Promise<PromoCodeList> {
    return this.codes.list(eventId, query);
  }

  @Get('export')
  @RequireRole(...CAN_READ_CODES)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @ApiProduces('text/csv')
  @ApiOkResponse({ schema: { type: 'string' } })
  exportCodes(
    @Param('eventId') eventId: string,
    @Query() query: ExportPromoCodesQueryDto,
  ): Promise<string> {
    return this.codes.exportCsv(eventId, query);
  }

  @Get('batches')
  @RequireRole(...CAN_READ_CODES)
  @ZodResponse({ type: PromoBatchListDto })
  batches(@Param('eventId') eventId: string): Promise<PromoBatchList> {
    return this.codes.batches(eventId);
  }

  @Post('batches')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ status: 201, type: PromoBatchResultDto })
  @ApiConflictResponse({ type: PromoProblemDto.Output })
  generate(
    @Param('eventId') eventId: string,
    @Body() body: PromoBatchInputDto,
  ): Promise<PromoBatchResult> {
    return this.codes.generate(eventId, body);
  }

  @Patch('batches')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @HttpCode(204)
  setBatchStatus(
    @Param('eventId') eventId: string,
    @Body() { name, isActive }: PromoBatchStatusDto,
  ): Promise<void> {
    return this.codes.setBatchActive(eventId, name, isActive);
  }

  @Post()
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ZodResponse({ status: 201, type: PromoCodeDto })
  @ApiConflictResponse({ type: PromoProblemDto.Output })
  create(
    @Param('eventId') eventId: string,
    @Body() body: PromoCodeInputDto,
  ): Promise<PromoCodeView> {
    return this.codes.create(eventId, body);
  }

  @Patch(':promoCodeId')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being edited' })
  @ZodResponse({ type: PromoCodeDto })
  @ApiConflictResponse({ type: PromoProblemDto.Output })
  @ApiResponse({ status: 428, type: PromoProblemDto.Output })
  update(
    @Param('eventId') eventId: string,
    @Param('promoCodeId') promoCodeId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: PromoCodeInputDto,
  ): Promise<PromoCodeView> {
    return this.codes.update(eventId, promoCodeId, ifMatch, body);
  }

  @Delete(':promoCodeId')
  @RequireRole(...EVENT_EDITOR_ROLES)
  @HttpCode(204)
  @ApiConflictResponse({ type: PromoProblemDto.Output })
  remove(
    @Param('eventId') eventId: string,
    @Param('promoCodeId') promoCodeId: string,
  ): Promise<void> {
    return this.codes.remove(eventId, promoCodeId);
  }
}
