import { organizationReadinessSchema, readinessVisibilitySchema } from '@mela/contracts';
import type { OrganizationReadiness } from '@mela/contracts';
import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireAbility } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { ReadinessService } from '../application/readiness.service.js';

class OrganizationReadinessDto extends createZodDto(organizationReadinessSchema) {}
class ReadinessVisibilityDto extends createZodDto(readinessVisibilitySchema) {}

/** How far the organisation is from a first sale or booking, for whoever is signed in. */
@ApiTags('Organizations')
@ApiCookieAuth()
@ApiProblems('unauthorized')
@Controller('organizations/:orgId/readiness')
export class ReadinessController {
  constructor(private readonly readiness: ReadinessService) {}

  @Get()
  @RequireAbility('read', 'Organization')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: OrganizationReadinessDto })
  @ApiProblems('notFound')
  get(@Session() { user }: UserSession): Promise<OrganizationReadiness> {
    return this.readiness.readiness(user.id);
  }

  /** Each member hides the card for themselves, and can bring it back from Settings. */
  @Put('visibility')
  @RequireAbility('read', 'Organization')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: OrganizationReadinessDto })
  @ApiProblems('notFound')
  setVisibility(
    @Body() { hidden }: ReadinessVisibilityDto,
    @Session() { user }: UserSession,
  ): Promise<OrganizationReadiness> {
    return this.readiness.setHidden(user.id, hidden);
  }
}
