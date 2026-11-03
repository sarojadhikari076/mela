import { Controller, Get } from '@nestjs/common';
import { ApiCookieAuth, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { currentUserSchema, problemSchema } from '@ticketpulse/contracts';
import type { CurrentUser } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated } from '../../../core/authorization/policy.js';
import { TwoFactorPolicy, type SessionUser } from '../application/two-factor-policy.js';

class CurrentUserDto extends createZodDto(currentUserSchema) {}
class ProblemDto extends createZodDto(problemSchema) {}

type SessionWithOrganization = UserSession & {
  user: UserSession['user'] & SessionUser;
  session: UserSession['session'] & { activeOrganizationId?: string | null };
};

@ApiTags('Identity')
@ApiCookieAuth()
@Controller('me')
export class MeController {
  constructor(private readonly twoFactor: TwoFactorPolicy) {}

  @Get()
  @Authenticated()
  @ZodResponse({ type: CurrentUserDto })
  @ApiUnauthorizedResponse({ type: ProblemDto.Output })
  async me(@Session() { user, session }: SessionWithOrganization): Promise<CurrentUser> {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      activeOrganizationId: session.activeOrganizationId ?? null,
      ...(await this.twoFactor.describe(user)),
    };
  }
}
