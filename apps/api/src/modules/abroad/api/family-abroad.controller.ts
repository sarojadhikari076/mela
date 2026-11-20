import {
  FAMILY_TOKEN_HEADER,
  abroadSettingsInputSchema,
  abroadSettingsSchema,
  blessingDecisionSchema,
  sagunQrUploadInputSchema,
  sagunQrUploadSchema,
  type AbroadSettings,
  type SagunQrUpload,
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
  Put,
} from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { ORDER_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { AbroadHost } from '../application/abroad-host.service.js';

class AbroadSettingsInputDto extends createZodDto(abroadSettingsInputSchema) {}
class AbroadSettingsDto extends createZodDto(abroadSettingsSchema) {}
class BlessingDecisionDto extends createZodDto(blessingDecisionSchema) {}
class SagunQrUploadInputDto extends createZodDto(sagunQrUploadInputSchema) {}
class SagunQrUploadDto extends createZodDto(sagunQrUploadSchema) {}

/**
 * The host's side of the page from abroad (doc 22, P2e): on the family's proof, the host's alone
 * (403 `NOT_THE_HOST` for a delegate), never a venue member's role.
 */
@ApiTags('Family')
@Controller('family/bookings/:bookingId/abroad')
export class FamilyAbroadController {
  constructor(private readonly host: AbroadHost) {}

  @Get()
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @Header('Cache-Control', 'no-store')
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: true })
  @ZodResponse({ type: AbroadSettingsDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound')
  read(
    @Headers(FAMILY_TOKEN_HEADER) token: string | undefined,
    @Param('bookingId') bookingId: string,
  ): Promise<AbroadSettings> {
    return this.host.read(token, bookingId);
  }

  @Put()
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: true })
  @ZodResponse({ type: AbroadSettingsDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
  save(
    @Headers(FAMILY_TOKEN_HEADER) token: string | undefined,
    @Param('bookingId') bookingId: string,
    @Body() body: AbroadSettingsInputDto,
  ): Promise<AbroadSettings> {
    return this.host.save(token, bookingId, body);
  }

  @Patch('blessings/:blessingId')
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: true })
  @ZodResponse({ type: AbroadSettingsDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound')
  decide(
    @Headers(FAMILY_TOKEN_HEADER) token: string | undefined,
    @Param('bookingId') bookingId: string,
    @Param('blessingId') blessingId: string,
    @Body() body: BlessingDecisionDto,
  ): Promise<AbroadSettings> {
    return this.host.decide(token, bookingId, blessingId, body);
  }

  @Post('qr')
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @HttpCode(200)
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: true })
  @ZodResponse({ status: 200, type: SagunQrUploadDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
  prepareQr(
    @Headers(FAMILY_TOKEN_HEADER) token: string | undefined,
    @Param('bookingId') bookingId: string,
    @Body() body: SagunQrUploadInputDto,
  ): Promise<SagunQrUpload> {
    return this.host.prepareQr(token, bookingId, body);
  }

  @Post('qr/:uploadId/complete')
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @HttpCode(200)
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: true })
  @ZodResponse({ status: 200, type: AbroadSettingsDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
  completeQr(
    @Headers(FAMILY_TOKEN_HEADER) token: string | undefined,
    @Param('bookingId') bookingId: string,
    @Param('uploadId') uploadId: string,
  ): Promise<AbroadSettings> {
    return this.host.completeQr(token, bookingId, uploadId);
  }

  @Delete('qr')
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: true })
  @ZodResponse({ type: AbroadSettingsDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict')
  removeQr(
    @Headers(FAMILY_TOKEN_HEADER) token: string | undefined,
    @Param('bookingId') bookingId: string,
  ): Promise<AbroadSettings> {
    return this.host.removeQr(token, bookingId);
  }
}
