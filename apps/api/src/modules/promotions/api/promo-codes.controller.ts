import {
  exportPromoCodesQuerySchema,
  listPromoCodesQuerySchema,
  promoBatchInputSchema,
  promoBatchListSchema,
  promoBatchResultSchema,
  promoBatchStatusSchema,
  promoCodeInputSchema,
  promoCodeListSchema,
  promoCodeSchema,
} from '@mela/contracts';
import type {
  PromoBatchList,
  PromoBatchResult,
  PromoCodeList,
  PromoCodeView,
} from '@mela/contracts';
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
  ApiCookieAuth,
  ApiHeader,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiParam,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { KeptFromStaff, RequireAbility } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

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

/** A code is worth money to anyone who reads it, and the door has no use for them. */
@ApiTags('Promotions')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@Controller('organizations/:orgId/events/:eventId/promo-codes')
export class PromoCodesController {
  constructor(private readonly codes: PromoCodesService) {}

  @Get()
  @RequireAbility('read', 'PromoCode')
  @ZodResponse({ type: PromoCodeListDto })
  list(
    @Param('eventId') eventId: string,
    @Query() query: ListPromoCodesQueryDto,
  ): Promise<PromoCodeList> {
    return this.codes.list(eventId, query);
  }

  @Get('export')
  @KeptFromStaff()
  @RequireAbility('read', 'PromoCode')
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
  @RequireAbility('read', 'PromoCode')
  @ZodResponse({ type: PromoBatchListDto })
  batches(@Param('eventId') eventId: string): Promise<PromoBatchList> {
    return this.codes.batches(eventId);
  }

  @Post('batches')
  @RequireAbility('write', 'PromoCode')
  @ZodResponse({ status: 201, type: PromoBatchResultDto })
  @ApiProblems('conflict')
  generate(
    @Param('eventId') eventId: string,
    @Body() body: PromoBatchInputDto,
  ): Promise<PromoBatchResult> {
    return this.codes.generate(eventId, body);
  }

  @Patch('batches')
  @RequireAbility('write', 'PromoCode')
  @HttpCode(204)
  @ApiNoContentResponse()
  setBatchStatus(
    @Param('eventId') eventId: string,
    @Body() { name, isActive }: PromoBatchStatusDto,
  ): Promise<void> {
    return this.codes.setBatchActive(eventId, name, isActive);
  }

  @Post()
  @RequireAbility('write', 'PromoCode')
  @ZodResponse({ status: 201, type: PromoCodeDto })
  @ApiProblems('conflict')
  create(
    @Param('eventId') eventId: string,
    @Body() body: PromoCodeInputDto,
  ): Promise<PromoCodeView> {
    return this.codes.create(eventId, body);
  }

  @Patch(':promoCodeId')
  @RequireAbility('write', 'PromoCode')
  @ApiHeader({ name: 'If-Match', required: true, description: 'The version being edited' })
  @ZodResponse({ type: PromoCodeDto })
  @ApiProblems('conflict', 'preconditionRequired')
  update(
    @Param('eventId') eventId: string,
    @Param('promoCodeId') promoCodeId: string,
    @Headers('if-match') ifMatch: string | undefined,
    @Body() body: PromoCodeInputDto,
  ): Promise<PromoCodeView> {
    return this.codes.update(eventId, promoCodeId, ifMatch, body);
  }

  @Delete(':promoCodeId')
  @RequireAbility('write', 'PromoCode')
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('conflict')
  remove(
    @Param('eventId') eventId: string,
    @Param('promoCodeId') promoCodeId: string,
  ): Promise<void> {
    return this.codes.remove(eventId, promoCodeId);
  }
}
