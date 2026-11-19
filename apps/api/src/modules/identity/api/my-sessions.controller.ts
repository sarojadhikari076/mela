import { signedInDeviceListSchema, type SignedInDeviceList } from '@mela/contracts';
import { Controller, Delete, Get, HttpCode, Param, Req } from '@nestjs/common';
import { ApiCookieAuth, ApiNoContentResponse, ApiParam, ApiTags } from '@nestjs/swagger';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request } from 'express';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { SignedInDevices } from '../application/signed-in-devices.service.js';

class SignedInDeviceListDto extends createZodDto(signedInDeviceListSchema) {}

/**
 * The signed-in person's own sessions, for Account › Security (decision 843). Every route is
 * the caller's alone: the session in the cookie names whose sessions these are, and no id from
 * anyone else's reaches them. Signing out everywhere else is Better Auth's own
 * `/v1/auth/revoke-other-sessions`.
 */
@ApiTags('Identity')
@ApiCookieAuth()
@ApiProblems('unauthorized')
@Controller('me/sessions')
export class MySessionsController {
  constructor(private readonly devices: SignedInDevices) {}

  @Get()
  @Authenticated()
  @ZodResponse({ type: SignedInDeviceListDto })
  async list(@Session() { user, session }: UserSession): Promise<SignedInDeviceList> {
    return { items: await this.devices.list({ userId: user.id, currentToken: session.token }) };
  }

  @Delete(':sessionId')
  @Authenticated()
  @HttpCode(204)
  @ApiParam({ name: 'sessionId', type: String })
  @ApiNoContentResponse()
  @ApiProblems('notFound', 'conflict')
  revoke(
    @Param('sessionId') sessionId: string,
    @Session() { user, session }: UserSession,
    @Req() request: Request,
  ): Promise<void> {
    return this.devices.revoke({
      userId: user.id,
      currentToken: session.token,
      sessionId,
      headers: fromNodeHeaders(request.headers),
    });
  }
}
