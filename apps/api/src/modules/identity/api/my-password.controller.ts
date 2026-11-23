import { setPasswordRequestSchema } from '@mela/contracts';
import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { ApiCookieAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request } from 'express';
import { createZodDto } from 'nestjs-zod';

import { Authenticated } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { FIRST_PASSWORD_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { FirstPassword } from '../application/first-password.js';

class SetPasswordDto extends createZodDto(setPasswordRequestSchema) {}

/**
 * The signed-in account's first password (decision 1058), for one made by a code or by Google or
 * Apple. Changing a password is Better Auth's `/v1/auth/change-password`, with the current one.
 */
@ApiTags('Identity')
@ApiCookieAuth()
@ApiProblems('unauthorized')
@Controller('me/password')
export class MyPasswordController {
  constructor(private readonly firstPassword: FirstPassword) {}

  /** 409 `PASSWORD_ALREADY_SET` once it has one; 409 `EMAIL_ADDRESS_NEEDED` for a mobile's. */
  @Post()
  @Throttle(FIRST_PASSWORD_LIMIT)
  @Authenticated()
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('conflict', 'unprocessable')
  set(
    @Session() { user }: UserSession,
    @Body() { password }: SetPasswordDto,
    @Req() request: Request,
  ): Promise<void> {
    return this.firstPassword.set({
      userId: user.id,
      password,
      headers: fromNodeHeaders(request.headers),
    });
  }
}
