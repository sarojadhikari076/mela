import {
  abroadPageSchema,
  blessingInputSchema,
  hallScreenSchema,
  type AbroadPage,
  type HallScreen,
} from '@mela/contracts';
import { Body, Controller, Get, Header, Headers, HttpCode, Param, Post } from '@nestjs/common';
import { ApiAcceptedResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { CLIENT_ADDRESS_HEADER } from '#core/http/client-address.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { BLESSING_LIMIT, LIVE_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { AbroadPages } from '../application/abroad-pages.service.js';

class AbroadPageDto extends createZodDto(abroadPageSchema) {}
class HallScreenDto extends createZodDto(hallScreenSchema) {}
class BlessingInputDto extends createZodDto(blessingInputSchema) {}

/**
 * The page from abroad (doc 22, P2e; decisions 958 to 962), public to whoever has its link: no
 * account and no code, because relatives abroad have neither a Nepali number nor a reason to
 * prove one. The key in the link is the whole of its authority, and it opens the least.
 */
@ApiTags('Abroad')
@Controller('abroad/:key')
export class AbroadController {
  constructor(private readonly pages: AbroadPages) {}

  @Get()
  @Public()
  @Throttle(LIVE_LIMIT)
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: AbroadPageDto })
  @ApiProblems('notFound')
  read(@Param('key') key: string): Promise<AbroadPage> {
    return this.pages.read(key);
  }

  @Get('screen')
  @Public()
  @Throttle(LIVE_LIMIT)
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: HallScreenDto })
  @ApiProblems('notFound')
  screen(@Param('key') key: string): Promise<HallScreen> {
    return this.pages.screen(key);
  }

  @Post('blessings')
  @Public()
  @Throttle(BLESSING_LIMIT)
  @HttpCode(202)
  @ApiAcceptedResponse()
  @ApiProblems('notFound', 'forbidden', 'unprocessable', 'tooManyRequests')
  bless(
    @Param('key') key: string,
    @Body() body: BlessingInputDto,
    @Headers(CLIENT_ADDRESS_HEADER) clientAddress: string | undefined,
  ): Promise<void> {
    return this.pages.bless(key, body, clientAddress ?? '');
  }
}
