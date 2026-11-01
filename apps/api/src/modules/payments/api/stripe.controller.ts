import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiParam,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import {
  onboardingLinkSchema,
  PAYOUT_EDITOR_ROLES,
  PAYOUT_READER_ROLES,
  payoutAccountSchema,
  problemSchema,
} from '@ticketpulse/contracts';
import type { OnboardingLink, PayoutAccount } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { PayoutAccountsService } from '../application/payout-accounts.service.js';

class PayoutAccountDto extends createZodDto(payoutAccountSchema) {}
class OnboardingLinkDto extends createZodDto(onboardingLinkSchema) {}
class StripeProblemDto extends createZodDto(problemSchema) {}

@ApiTags('Payouts')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: StripeProblemDto.Output })
@ApiForbiddenResponse({ type: StripeProblemDto.Output })
@Controller('organizations/:orgId/stripe')
export class StripeController {
  constructor(private readonly payouts: PayoutAccountsService) {}

  @Get()
  @RequireRole(...PAYOUT_READER_ROLES)
  @ZodResponse({ type: PayoutAccountDto })
  current(): Promise<PayoutAccount> {
    return this.payouts.current();
  }

  @Post('onboarding-link')
  @HttpCode(200)
  @RequireRole(...PAYOUT_EDITOR_ROLES)
  @ZodResponse({ status: 200, type: OnboardingLinkDto })
  @ApiServiceUnavailableResponse({ type: StripeProblemDto.Output })
  onboardingLink(@Session() { user }: UserSession): Promise<OnboardingLink> {
    return this.payouts.onboardingLink(user.email);
  }

  @Post('refresh')
  @HttpCode(200)
  @RequireRole(...PAYOUT_EDITOR_ROLES)
  @ZodResponse({ status: 200, type: PayoutAccountDto })
  @ApiNotFoundResponse({ type: StripeProblemDto.Output })
  @ApiServiceUnavailableResponse({ type: StripeProblemDto.Output })
  refresh(): Promise<PayoutAccount> {
    return this.payouts.refresh();
  }
}
