import {
  accountContactListSchema,
  accountFamilySessionsSchema,
  accountInvitationListSchema,
  accountOrdersSchema,
  requestAccountContactSchema,
  updateMeSchema,
  verifyAccountContactSchema,
  type AccountContactList,
  type AccountFamilySessions,
  type AccountInvitationList,
  type AccountOrders,
} from '@mela/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiAcceptedResponse, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { TICKET_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { AccountInvitations } from '../../hosts/index.js';
import { UserDirectory } from '../../identity/index.js';
import { AccountContacts } from '../application/account-contacts.js';
import { AccountReach } from '../application/account-reach.js';

class RequestAccountContactDto extends createZodDto(requestAccountContactSchema) {}
class VerifyAccountContactDto extends createZodDto(verifyAccountContactSchema) {}
class AccountContactListDto extends createZodDto(accountContactListSchema) {}
class AccountOrdersDto extends createZodDto(accountOrdersSchema) {}
class AccountFamilySessionsDto extends createZodDto(accountFamilySessionsSchema) {}
class AccountInvitationListDto extends createZodDto(accountInvitationListSchema) {}
class UpdateAccountDto extends createZodDto(updateMeSchema) {}

/**
 * A buyer account's own (ADR 0012, decision 1033): the contacts it proved, the orders and family
 * pages they reach. Any signed-in account, staff's too, as everyone buys tickets.
 */
@ApiTags('Account')
@Controller('account')
export class AccountController {
  constructor(
    private readonly contacts: AccountContacts,
    private readonly reach: AccountReach,
    private readonly invited: AccountInvitations,
    private readonly users: UserDirectory,
  ) {}

  /**
   * The account's own name and language, by the same rule as the dashboard's `PATCH /v1/me`, on
   * the takers' side, which the storefront's session reaches and `/v1/me` stays out of (ADR 0015,
   * decision 1046). A new family names itself here as it first lands in `/me`.
   */
  @Patch()
  @Authenticated()
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('unauthorized', 'unprocessable')
  async update(
    @Session() { user }: UserSession,
    @Body() { name, language }: UpdateAccountDto,
  ): Promise<void> {
    await this.users.update(user.id, {
      ...(name !== undefined && { name }),
      ...(language !== undefined && { language }),
    });
  }

  @Get('contacts')
  @Authenticated()
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: AccountContactListDto })
  async listContacts(@Session() { user }: UserSession): Promise<AccountContactList> {
    return { items: await this.contacts.list(user) };
  }

  @Post('contacts')
  @Authenticated()
  @Throttle(TICKET_LOOKUP_LIMIT)
  @HttpCode(202)
  @ApiAcceptedResponse()
  requestContact(@Body() body: RequestAccountContactDto): Promise<void> {
    return this.contacts.request(body);
  }

  @Post('contacts/verify')
  @Authenticated()
  @Throttle(TICKET_LOOKUP_LIMIT)
  @HttpCode(200)
  @ZodResponse({ type: AccountContactListDto })
  async verifyContact(
    @Session() { user }: UserSession,
    @Body() body: VerifyAccountContactDto,
  ): Promise<AccountContactList> {
    return { items: await this.contacts.verify(user, body) };
  }

  @Delete('contacts/:id')
  @Authenticated()
  @HttpCode(204)
  @ApiNoContentResponse()
  async removeContact(
    @Session() { user }: UserSession,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    if (!(await this.contacts.remove(user, id))) {
      throw new NotFoundException();
    }
  }

  @Get('orders')
  @Authenticated()
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: AccountOrdersDto })
  orders(@Session() { user }: UserSession): Promise<AccountOrders> {
    return this.reach.orders(user);
  }

  @Get('family-sessions')
  @Authenticated()
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: AccountFamilySessionsDto })
  familySessions(@Session() { user }: UserSession): Promise<AccountFamilySessions> {
    return this.reach.familySessions(user);
  }

  /** The invitations sent to its proved mobiles and addresses, the soonest first (ADR 0015). */
  @Get('invitations')
  @Authenticated()
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: AccountInvitationListDto })
  async invitations(@Session() { user }: UserSession): Promise<AccountInvitationList> {
    return { invitations: await this.invited.of(await this.contacts.reachable(user)) };
  }
}
