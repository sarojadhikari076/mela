import { Controller, Get } from '@nestjs/common';
import { ApiCookieAuth, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { currentUserSchema, problemSchema } from '@ticketpulse/contracts';
import type { CurrentUser } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated } from '../../../core/authorization/policy.js';
import { TwoFactorPolicy, type SessionUser } from '../../identity/index.js';
import { OrganizationsService } from '../application/organizations.service.js';

class CurrentUserDto extends createZodDto(currentUserSchema) {}
class ProblemDto extends createZodDto(problemSchema) {}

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
  ) {}

  @Get()
  @Authenticated()
  @ZodResponse({ type: CurrentUserDto })
  @ApiUnauthorizedResponse({ type: ProblemDto.Output })
  async me(@Session() { user, session }: SessionWithOrganization): Promise<CurrentUser> {
    const [described, memberships] = await Promise.all([
      this.twoFactor.describe(user),
      this.organizations.listMemberships(user.id),
    ]);

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      activeOrganizationId: session.activeOrganizationId ?? null,
      ...described,
      memberships,
    };
  }
}
