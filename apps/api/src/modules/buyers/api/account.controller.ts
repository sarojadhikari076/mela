import {
  accountContactListSchema,
  accountFamilySessionsSchema,
  accountOrdersSchema,
  requestAccountContactSchema,
  verifyAccountContactSchema,
  type AccountContactList,
  type AccountFamilySessions,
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
  Post,
} from '@nestjs/common';
import { ApiAcceptedResponse, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated } from '#core/authorization/policy.js';
import { TICKET_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { AccountContacts } from '../application/account-contacts.js';
import { AccountReach } from '../application/account-reach.js';

class RequestAccountContactDto extends createZodDto(requestAccountContactSchema) {}
class VerifyAccountContactDto extends createZodDto(verifyAccountContactSchema) {}
class AccountContactListDto extends createZodDto(accountContactListSchema) {}
class AccountOrdersDto extends createZodDto(accountOrdersSchema) {}
class AccountFamilySessionsDto extends createZodDto(accountFamilySessionsSchema) {}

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
  ) {}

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
}
