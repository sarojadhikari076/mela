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
  listMembersQuerySchema,
  memberListSchema,
  membershipListSchema,
  organizationSchema,
  problemSchema,
  updateMemberRoleSchema,
  VAT_EDITOR_ROLES,
  VAT_READER_ROLES,
  vatSettingsSchema,
} from '@ticketpulse/contracts';
import type { MemberList, MembershipList, Organization, VatSettings } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated, RequireRole } from '../../../core/authorization/policy.js';
import { OrganizationsService } from '../application/organizations.service.js';

class CreateOrganizationDto extends createZodDto(createOrganizationSchema) {}
class OrganizationDto extends createZodDto(organizationSchema) {}
class MembershipListDto extends createZodDto(membershipListSchema) {}
class MemberListDto extends createZodDto(memberListSchema) {}
class ListMembersQueryDto extends createZodDto(listMembersQuerySchema) {}
class UpdateMemberRoleDto extends createZodDto(updateMemberRoleSchema) {}
class VatSettingsDto extends createZodDto(vatSettingsSchema) {}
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

  @Get(':orgId/vat')
  @RequireRole(...VAT_READER_ROLES)
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: VatSettingsDto })
  @ApiForbiddenResponse({ type: OrganizationProblemDto.Output })
  @ApiNotFoundResponse({ type: OrganizationProblemDto.Output })
  vatSettings(): Promise<VatSettings> {
    return this.organizations.vatSettings();
  }

  @Put(':orgId/vat')
  @RequireRole(...VAT_EDITOR_ROLES)
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: VatSettingsDto })
  @ApiForbiddenResponse({ type: OrganizationProblemDto.Output })
  @ApiNotFoundResponse({ type: OrganizationProblemDto.Output })
  setVatSettings(@Body() body: VatSettingsDto): Promise<VatSettings> {
    return this.organizations.setVatSettings(body);
  }

  @Get(':orgId/members')
  @RequireRole('owner', 'admin')
  @ApiParam({ name: 'orgId', type: String })
  @ZodResponse({ type: MemberListDto })
  @ApiForbiddenResponse({ type: OrganizationProblemDto.Output })
  @ApiNotFoundResponse({ type: OrganizationProblemDto.Output })
  members(@Query() query: ListMembersQueryDto): Promise<MemberList> {
    return this.organizations.listMembers(query);
  }

  @Patch(':orgId/members/:memberId')
  @RequireRole('owner', 'admin')
  @HttpCode(204)
  @ApiParam({ name: 'orgId', type: String })
  @ApiForbiddenResponse({ type: OrganizationProblemDto.Output })
  @ApiNotFoundResponse({ type: OrganizationProblemDto.Output })
  changeRole(
    @Param('memberId') memberId: string,
    @Body() body: UpdateMemberRoleDto,
    @Session() { user }: UserSession,
  ): Promise<void> {
    return this.organizations.changeRole(memberId, body, user.id);
  }

  @Delete(':orgId/members/:memberId')
  @RequireRole('owner', 'admin')
  @HttpCode(204)
  @ApiParam({ name: 'orgId', type: String })
  @ApiForbiddenResponse({ type: OrganizationProblemDto.Output })
  @ApiNotFoundResponse({ type: OrganizationProblemDto.Output })
  removeMember(
    @Param('memberId') memberId: string,
    @Session() { user }: UserSession,
  ): Promise<void> {
    return this.organizations.removeMember(memberId, user.id);
  }
}
