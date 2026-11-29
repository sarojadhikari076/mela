import {
  currentUserSchema,
  deleteMeSchema,
  myOrganizationListSchema,
  updateMeSchema,
} from '@mela/contracts';
import type { CurrentUser, MyOrganizationList } from '@mela/contracts';
import { Body, Controller, Delete, Get, HttpCode, Param, Patch } from '@nestjs/common';
import { ApiCookieAuth, ApiNoContentResponse, ApiParam, ApiTags } from '@nestjs/swagger';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { TwoFactorPolicy, UserDirectory, type SessionUser } from '../../identity/index.js';
import { ViewGrants } from '../../platform-settings/index.js';
import { AccountDeletionService } from '../application/account-deletion.service.js';
import { MyOrganizationsService } from '../application/my-organizations.service.js';
import { OrganizationsService } from '../application/organizations.service.js';

class CurrentUserDto extends createZodDto(currentUserSchema) {}
class UpdateMeDto extends createZodDto(updateMeSchema) {}
class DeleteMeDto extends createZodDto(deleteMeSchema) {}
class MyOrganizationListDto extends createZodDto(myOrganizationListSchema) {}

type SessionWithOrganization = UserSession & {
  user: UserSession['user'] & SessionUser;
  session: UserSession['session'] & { activeOrganizationId?: string | null };
};

/**
 * Who's signed in and where they belong. Here, above `identity`, because it carries the
 * memberships too: every dashboard page needs both, so they're one call (decision 286).
 */
@ApiTags('Identity')
@ApiCookieAuth()
@Controller('me')
export class MeController {
  constructor(
    private readonly twoFactor: TwoFactorPolicy,
    private readonly organizations: OrganizationsService,
    private readonly users: UserDirectory,
    private readonly views: ViewGrants,
    private readonly deletion: AccountDeletionService,
    private readonly myOrganizations: MyOrganizationsService,
  ) {}

  /** Each organisation the person is in, and whether they're its only owner (decision 848). */
  @Get('organizations')
  @Authenticated()
  @ZodResponse({ type: MyOrganizationListDto })
  async myOrganizationList(
    @Session() { user }: SessionWithOrganization,
  ): Promise<MyOrganizationList> {
    return { items: await this.myOrganizations.list(user.id) };
  }

  /**
   * Leaves an organisation (decision 848): 404 for one the person isn't in, 409 `LAST_OWNER` for
   * one they alone own. The session names who is leaving, so nobody can take anyone else off.
   */
  @Delete('organizations/:organizationId')
  @Authenticated()
  @HttpCode(204)
  @ApiParam({ name: 'organizationId', type: String })
  @ApiNoContentResponse()
  @ApiProblems('unauthorized', 'notFound', 'conflict')
  leave(
    @Param('organizationId') organizationId: string,
    @Session() { user }: SessionWithOrganization,
  ): Promise<void> {
    return this.myOrganizations.leave({ userId: user.id, name: user.name, organizationId });
  }

  @Get()
  @Authenticated()
  @ZodResponse({ type: CurrentUserDto })
  @ApiProblems('unauthorized')
  async me(@Session() { user, session }: SessionWithOrganization): Promise<CurrentUser> {
    const [described, memberships, language, grant] = await Promise.all([
      this.twoFactor.describe(user, session),
      this.organizations.listMemberships(user.id),
      this.users.language(user.id),
      this.views.current(user.id),
    ]);
    const viewed = grant ? await this.organizations.viewerMembership(grant.organizationId) : null;

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      activeOrganizationId: session.activeOrganizationId ?? null,
      ...described,
      language,
      memberships,
      viewing:
        grant && viewed ? { membership: viewed, expiresAt: grant.expiresAt.toISOString() } : null,
    };
  }

  /** Their own name, and the language the dashboard speaks (decision 442). */
  @Patch()
  @Authenticated()
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('unauthorized', 'unprocessable')
  async update(
    @Session() { user }: SessionWithOrganization,
    @Body() { name, language }: UpdateMeDto,
  ): Promise<void> {
    await this.users.update(user.id, {
      ...(name !== undefined && { name }),
      ...(language !== undefined && { language }),
    });
  }

  /**
   * Deletes the signed-in account (decision 767), with its address typed back. Refused, naming
   * them, while it alone owns an organisation with an event, booking or payout still to come.
   */
  @Delete()
  @Authenticated()
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('unauthorized', 'conflict', 'unprocessable')
  async remove(
    @Session() { user }: SessionWithOrganization,
    @Body() { confirmEmail }: DeleteMeDto,
  ): Promise<void> {
    await this.deletion.deleteAccount({
      userId: user.id,
      name: user.name,
      email: user.email,
      confirmEmail,
    });
  }
}
