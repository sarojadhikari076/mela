import {
  organizationProfileSchema,
  createOrganizationSchema,
  listMembersQuerySchema,
  memberListSchema,
  membershipListSchema,
  organizationSchema,
  updateOrganizationSchema,
  updateMemberRoleSchema,
  vatSettingsSchema,
} from '@mela/contracts';
import type {
  MemberList,
  MembershipList,
  Organization,
  OrganizationProfile,
  VatSettings,
} from '@mela/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiNoContentResponse, ApiParam, ApiTags } from '@nestjs/swagger';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated, RequireAbility } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { OrganizationsService } from '../application/organizations.service.js';

class CreateOrganizationDto extends createZodDto(createOrganizationSchema) {}
class UpdateOrganizationDto extends createZodDto(updateOrganizationSchema) {}
class OrganizationDto extends createZodDto(organizationSchema) {}
class MembershipListDto extends createZodDto(membershipListSchema) {}
class MemberListDto extends createZodDto(memberListSchema) {}
class ListMembersQueryDto extends createZodDto(listMembersQuerySchema) {}
class UpdateMemberRoleDto extends createZodDto(updateMemberRoleSchema) {}
class VatSettingsDto extends createZodDto(vatSettingsSchema) {}
class OrganizationProfileDto extends createZodDto(organizationProfileSchema) {}

@ApiTags('Organizations')
@ApiCookieAuth()
@ApiProblems('unauthorized')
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
  @ApiProblems('conflict')
  create(
    @Body() body: CreateOrganizationDto,
    @Session() { user }: UserSession,
  ): Promise<Organization> {
    return this.organizations.create(body, user.id);
  }

  @Get(':orgId')
  @RequireAbility('read', 'Organization')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: OrganizationDto })
  @ApiProblems('notFound')
  current(): Promise<Organization> {
    return this.organizations.current();
  }

  @Patch(':orgId')
  @RequireAbility('write', 'Organization')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: OrganizationDto })
  @ApiProblems('forbidden', 'notFound')
  update(@Body() body: UpdateOrganizationDto): Promise<Organization> {
    return this.organizations.update(body);
  }

  @Post(':orgId/terms')
  @HttpCode(200)
  @RequireAbility('write', 'Organization')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: OrganizationDto })
  @ApiProblems('forbidden', 'notFound')
  acceptTerms(@Session() { user }: UserSession): Promise<Organization> {
    return this.organizations.acceptTerms(user.id);
  }

  @Get(':orgId/profile')
  @RequireAbility('read', 'Organization')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: OrganizationProfileDto })
  @ApiProblems('notFound')
  profile(): Promise<OrganizationProfile> {
    return this.organizations.profile();
  }

  @Put(':orgId/profile')
  @RequireAbility('write', 'Organization')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: OrganizationProfileDto })
  @ApiProblems('forbidden', 'notFound')
  setProfile(@Body() body: OrganizationProfileDto): Promise<OrganizationProfile> {
    return this.organizations.setProfile(body);
  }

  @Get(':orgId/vat')
  @RequireAbility('read', 'VatSettings')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: VatSettingsDto })
  @ApiProblems('forbidden', 'notFound')
  vatSettings(): Promise<VatSettings> {
    return this.organizations.vatSettings();
  }

  @Put(':orgId/vat')
  @RequireAbility('write', 'VatSettings')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: VatSettingsDto })
  @ApiProblems('forbidden', 'notFound')
  setVatSettings(@Body() body: VatSettingsDto): Promise<VatSettings> {
    return this.organizations.setVatSettings(body);
  }

  @Get(':orgId/members')
  @RequireAbility('write', 'Team')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: MemberListDto })
  @ApiProblems('forbidden', 'notFound')
  members(@Query() query: ListMembersQueryDto): Promise<MemberList> {
    return this.organizations.listMembers(query);
  }

  @Patch(':orgId/members/:memberId')
  @RequireAbility('write', 'Team')
  @HttpCode(204)
  @ApiParam({ name: 'orgId', type: String })
  @ApiNoContentResponse()
  @ApiProblems('forbidden', 'notFound')
  changeRole(
    @Param('memberId') memberId: string,
    @Body() body: UpdateMemberRoleDto,
    @Session() { user }: UserSession,
  ): Promise<void> {
    return this.organizations.changeRole(memberId, body, user.id);
  }

  @Delete(':orgId/members/:memberId')
  @RequireAbility('write', 'Team')
  @HttpCode(204)
  @ApiParam({ name: 'orgId', type: String })
  @ApiNoContentResponse()
  @ApiProblems('forbidden', 'notFound')
  removeMember(
    @Param('memberId') memberId: string,
    @Session() { user }: UserSession,
  ): Promise<void> {
    return this.organizations.removeMember(memberId, user.id);
  }
}
