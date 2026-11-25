import {
  FAMILY_TOKEN_HEADER,
  giftLedgerSchema,
  giftOpsResultSchema,
  giftOpsSchema,
  givenGiftSchema,
  newGivenGiftSchema,
  type GiftLedger,
  type GiftOpsResult,
  type GivenGift,
} from '@mela/contracts';
import { Body, Controller, Delete, Get, Header, HttpCode, Param, Post } from '@nestjs/common';
import { ApiHeader, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { FamilyCredentials, type FamilyCredential } from '#core/family-proof/family-callers.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { ORDER_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { GiftTable } from '../application/gift-table.service.js';
import { Ledger } from '../application/ledger.service.js';

class GiftOpsDto extends createZodDto(giftOpsSchema) {}
class GiftOpsResultDto extends createZodDto(giftOpsResultSchema) {}
class GiftLedgerDto extends createZodDto(giftLedgerSchema) {}
class NewGivenGiftDto extends createZodDto(newGivenGiftSchema) {}
class GivenGiftDto extends createZodDto(givenGiftSchema) {}

/**
 * The sagun ledger (doc 22, P2d; decisions 950 to 957). The family's routes, beside the family's
 * page and on its proof alone, never a venue member's role: no venue route, console page, email or
 * audit entry carries a gift (rule 4). The ledger, its book and its erasure ask for a proof made
 * in the last day (955); the gift table takes any live one.
 */
@ApiTags('Family')
@Controller('family/bookings/:bookingId/gifts')
export class GiftsController {
  constructor(
    private readonly table: GiftTable,
    private readonly ledger: Ledger,
  ) {}

  @Post('ops')
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @HttpCode(200)
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: false })
  @ZodResponse({ status: 200, type: GiftOpsResultDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
  apply(
    @FamilyCredentials() credential: FamilyCredential,
    @Param('bookingId') bookingId: string,
    @Body() body: GiftOpsDto,
  ): Promise<GiftOpsResult> {
    return this.table.apply(credential, bookingId, body);
  }

  @Get()
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @Header('Cache-Control', 'no-store')
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: false })
  @ZodResponse({ type: GiftLedgerDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound')
  read(
    @FamilyCredentials() credential: FamilyCredential,
    @Param('bookingId') bookingId: string,
  ): Promise<GiftLedger> {
    return this.ledger.read(credential, bookingId);
  }

  @Delete()
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @HttpCode(204)
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: false })
  @ApiNoContentResponse()
  @ApiProblems('unauthorized', 'forbidden', 'notFound')
  erase(
    @FamilyCredentials() credential: FamilyCredential,
    @Param('bookingId') bookingId: string,
  ): Promise<void> {
    return this.ledger.erase(credential, bookingId);
  }

  @Post('given')
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: false })
  @ZodResponse({ status: 201, type: GivenGiftDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'unprocessable')
  give(
    @FamilyCredentials() credential: FamilyCredential,
    @Param('bookingId') bookingId: string,
    @Body() body: NewGivenGiftDto,
  ): Promise<GivenGift> {
    return this.ledger.give(credential, bookingId, body);
  }

  @Delete('given/:givenId')
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @HttpCode(204)
  @ApiHeader({ name: FAMILY_TOKEN_HEADER, required: false })
  @ApiNoContentResponse()
  @ApiProblems('unauthorized', 'forbidden', 'notFound')
  ungive(
    @FamilyCredentials() credential: FamilyCredential,
    @Param('bookingId') bookingId: string,
    @Param('givenId') givenId: string,
  ): Promise<void> {
    return this.ledger.ungive(credential, bookingId, givenId);
  }
}
