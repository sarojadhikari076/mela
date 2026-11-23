import {
  accountDataExportSchema,
  accountDeletionSchema,
  deleteAccountSchema,
  requestAccountDeletionSchema,
  type AccountDataExport,
  type AccountDeletion,
} from '@mela/contracts';
import { Body, Controller, Get, Header, HttpCode, Post } from '@nestjs/common';
import { ApiAcceptedResponse, ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { TICKET_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { AccountData } from '../application/account-data.js';

class AccountDataExportDto extends createZodDto(accountDataExportSchema) {}
class RequestAccountDeletionDto extends createZodDto(requestAccountDeletionSchema) {}
class DeleteAccountDto extends createZodDto(deleteAccountSchema) {}
class AccountDeletionDto extends createZodDto(accountDeletionSchema) {}

/**
 * A buyer account's rights over its data (doc 09; decision 1048), for Mela and the storefront: a
 * copy of everything it reaches, and closing it, which Apple asks for inside the app.
 */
@ApiTags('Account')
@ApiCookieAuth()
@ApiProblems('unauthorized')
@Controller('account')
export class AccountDataController {
  constructor(private readonly data: AccountData) {}

  @Get('data')
  @Authenticated()
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: AccountDataExportDto })
  exportFor(@Session() { user }: UserSession): Promise<AccountDataExport> {
    return this.data.exportFor(user);
  }

  /** The code that closes the account, to what it signs in with. */
  @Post('deletion/code')
  @Authenticated()
  @Throttle(TICKET_LOOKUP_LIMIT)
  @HttpCode(202)
  @ApiAcceptedResponse()
  @ApiProblems('conflict')
  requestDeletion(
    @Session() { user }: UserSession,
    @Body() body: RequestAccountDeletionDto,
  ): Promise<void> {
    return this.data.requestDeletion(user, body);
  }

  /** Irreversible: the account goes, and its contacts' orders keep only what the money needs. */
  @Post('deletion')
  @Authenticated()
  @Throttle(TICKET_LOOKUP_LIMIT)
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: AccountDeletionDto })
  @ApiProblems('conflict', 'unprocessable')
  delete(
    @Session() { user }: UserSession,
    @Body() body: DeleteAccountDto,
  ): Promise<AccountDeletion> {
    return this.data.delete(user, body);
  }
}
