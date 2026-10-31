import { Body, Controller, Get, Post } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import {
  createOrganizationSchema,
  memberListSchema,
  membershipListSchema,
  organizationSchema,
  problemSchema,
} from '@ticketpulse/contracts';
import type { MemberList, MembershipList, Organization } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated, RequireRole } from '../../../core/authorization/policy.js';
import { OrganizationsService } from '../application/organizations.service.js';

class CreateOrganizationDto extends createZodDto(createOrganizationSchema) {}
class OrganizationDto extends createZodDto(organizationSchema) {}
class MembershipListDto extends createZodDto(membershipListSchema) {}
class MemberListDto extends createZodDto(memberListSchema) {}
class OrganizationProblemDto extends createZodDto(problemSchema) {}

@ApiTags('Organizations')
@ApiCookieAuth()
@ApiUnauthorizedResponse({ type: OrganizationProblemDto.Output })
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Get()
  @Authenticated()
  @ZodResponse({ type: MembershipListDto })
  async list(@Session() { user }: UserSession): Promise<MembershipList> {
    return { items: await this.organizations.listMemberships(user.id) };
  }

  @Post()
  @Authenticated()
  @ZodResponse({ status: 201, type: OrganizationDto })
  @ApiConflictResponse({ type: OrganizationProblemDto.Output })
  create(
    @Body() body: CreateOrganizationDto,
    @Session() { user }: UserSession,
  ): Promise<Organization> {
    return this.organizations.create(body, user.id);
  }

  @Get(':orgId')
  @RequireRole()
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: OrganizationDto })
  @ApiNotFoundResponse({ type: OrganizationProblemDto.Output })
  current(): Promise<Organization> {
    return this.organizations.current();
  }

  @Get(':orgId/members')
  @RequireRole('owner', 'admin')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: MemberListDto })
  @ApiForbiddenResponse({ type: OrganizationProblemDto.Output })
  @ApiNotFoundResponse({ type: OrganizationProblemDto.Output })
  async members(): Promise<MemberList> {
    return { items: await this.organizations.listMembers() };
  }
}
