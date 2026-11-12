import { organizationPlanSchema, publicFeesSchema } from '@mela/contracts';
import type { OrganizationPlan, PublicFees } from '@mela/contracts';
import { Controller, Get, Header, Param } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public, RequireAbility } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { OrganizationLimits } from '../application/organization-limits.js';
import { OrganizationPolicies } from '../application/organization-policies.js';
import { PublicFeesService } from '../application/public-fees.js';

class PublicFeesDto extends createZodDto(publicFeesSchema) {}
class OrganizationPlanDto extends createZodDto(organizationPlanSchema) {}

/** A minute at the CDN: the pricing page is read by everyone and changes when staff say so. */
const FEES_CACHE = 'public, max-age=60';

@ApiTags('Public')
/** Read by the Next server for everyone at once, so counting by address would stop them all. */
@SkipThrottle()
@Controller('public/fees')
export class PublicFeesController {
  constructor(private readonly fees: PublicFeesService) {}

  @Get()
  @Public()
  @Header('Cache-Control', FEES_CACHE)
  @ZodResponse({ type: PublicFeesDto })
  describe(): Promise<PublicFees> {
    return this.fees.describe();
  }
}

/** An organisation's own terms with Mela, which every member may read. */
@ApiTags('Organizations')
@ApiCookieAuth()
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@Controller('organizations/:orgId/plan')
export class OrganizationPlanController {
  constructor(
    private readonly policies: OrganizationPolicies,
    private readonly limits: OrganizationLimits,
  ) {}

  @Get()
  @RequireAbility('read', 'Organization')
  @ZodResponse({ type: OrganizationPlanDto })
  async describe(@Param('orgId') organizationId: string): Promise<OrganizationPlan> {
    const [{ trustLevel }, fees, limits] = await Promise.all([
      this.policies.policyFor(organizationId),
      this.policies.effectiveFees(organizationId),
      this.limits.usage(organizationId),
    ]);

    return { trustLevel, fees, limits };
  }
}
