import {
  discoveryDecisionSchema,
  isUuid,
  listPlatformAuditQuerySchema,
  listPlatformEventsQuerySchema,
  listPlatformOrdersQuerySchema,
  listPlatformOrganizationsQuerySchema,
  listPlatformUsersQuerySchema,
  platformAuditListSchema,
  platformEventListSchema,
  platformNoteInputSchema,
  platformNoteSchema,
  platformOrderListSchema,
  platformOrganizationDetailSchema,
  platformOrganizationListSchema,
  platformOverviewQuerySchema,
  platformOverviewSchema,
  platformReasonSchema,
  platformRetrySchema,
  platformRoleChangeSchema,
  platformSystemSchema,
  platformUserDetailSchema,
  platformUserListSchema,
} from '@mela/contracts';
import type {
  PlatformAuditList,
  PlatformEventList,
  PlatformNote,
  PlatformOrderList,
  PlatformOrganizationDetail,
  PlatformOrganizationList,
  PlatformOverview,
  PlatformSystem,
  PlatformUserDetail,
  PlatformUserList,
} from '@mela/contracts';
import {
  applyDecorators,
  Body,
  Controller,
  Get,
  HttpCode,
  Injectable,
  Param,
  Post,
  Put,
  Query,
  type PipeTransform,
} from '@nestjs/common';
import { ApiCookieAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { z } from 'zod';

import { RequirePlatformRole } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { PlatformActionsService } from '../application/platform-actions.service.js';
import { PlatformReadService } from '../application/platform-read.service.js';
import { PlatformSystemService } from '../application/platform-system.service.js';
import { PlatformTargetNotFoundError } from '../domain/platform-errors.js';
import { PlatformAuditRepository } from '../infrastructure/platform-audit.repository.js';
import { PlatformOrganizationsRepository } from '../infrastructure/platform-organizations.repository.js';
import { PlatformPeopleRepository } from '../infrastructure/platform-people.repository.js';

class PlatformOverviewDto extends createZodDto(platformOverviewSchema) {}
class PlatformOverviewQueryDto extends createZodDto(platformOverviewQuerySchema) {}
class PlatformOrganizationListDto extends createZodDto(platformOrganizationListSchema) {}
class PlatformOrganizationDetailDto extends createZodDto(platformOrganizationDetailSchema) {}
class PlatformListOrganizationsQueryDto extends createZodDto(
  listPlatformOrganizationsQuerySchema,
) {}
class PlatformEventListDto extends createZodDto(platformEventListSchema) {}
class PlatformListEventsQueryDto extends createZodDto(listPlatformEventsQuerySchema) {}
class PlatformUserListDto extends createZodDto(platformUserListSchema) {}
class PlatformUserDetailDto extends createZodDto(platformUserDetailSchema) {}
class PlatformListUsersQueryDto extends createZodDto(listPlatformUsersQuerySchema) {}
class PlatformOrderListDto extends createZodDto(platformOrderListSchema) {}
class PlatformListOrdersQueryDto extends createZodDto(listPlatformOrdersQuerySchema) {}
class PlatformAuditListDto extends createZodDto(platformAuditListSchema) {}
class PlatformListAuditQueryDto extends createZodDto(listPlatformAuditQuerySchema) {}
class PlatformSystemDto extends createZodDto(platformSystemSchema) {}
class PlatformRetryDto extends createZodDto(platformRetrySchema) {}
class PlatformReasonDto extends createZodDto(platformReasonSchema) {}
class PlatformNoteInputDto extends createZodDto(platformNoteInputSchema) {}
class PlatformNoteDto extends createZodDto(platformNoteSchema) {}
class PlatformDiscoveryDecisionDto extends createZodDto(discoveryDecisionSchema) {}
class PlatformRoleChangeDto extends createZodDto(platformRoleChangeSchema) {}
class PlatformSessionsEndedDto extends createZodDto(z.object({ sessions: z.number().int() })) {}

/** A malformed id finds nothing, as a well-formed one that doesn't exist. */
@Injectable()
class TargetIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isUuid(value)) {
      throw new PlatformTargetNotFoundError();
    }

    return value;
  }
}

const QUEUE_NAME = /^[\w.-]{1,100}$/;

/**
 * Every route needs platform staff. Support reads, and only admins change things. Anyone else is
 * told the route doesn't exist. Doc 14, decision 270.
 */
const PlatformRoutes = (tag: string): ClassDecorator =>
  applyDecorators(
    ApiTags(tag),
    ApiCookieAuth(),
    ApiProblems('unauthorized', 'forbidden', 'notFound'),
    RequirePlatformRole(),
  );

@PlatformRoutes('Platform')
@Controller('platform')
export class PlatformController {
  constructor(
    private readonly reads: PlatformReadService,
    private readonly people: PlatformPeopleRepository,
    private readonly log: PlatformAuditRepository,
    private readonly system: PlatformSystemService,
    private readonly actions: PlatformActionsService,
  ) {}

  @Get('overview')
  @ZodResponse({ type: PlatformOverviewDto })
  overview(@Query() query: PlatformOverviewQueryDto): Promise<PlatformOverview> {
    return this.reads.overview(query);
  }

  @Get('orders')
  @ZodResponse({ type: PlatformOrderListDto })
  orders(@Query() query: PlatformListOrdersQueryDto): Promise<PlatformOrderList> {
    return this.people.listOrders(query);
  }

  @Get('audit-log')
  @ZodResponse({ type: PlatformAuditListDto })
  auditLog(@Query() query: PlatformListAuditQueryDto): Promise<PlatformAuditList> {
    return this.log.list(query);
  }

  @Get('system')
  @ZodResponse({ type: PlatformSystemDto })
  describeSystem(): Promise<PlatformSystem> {
    return this.system.describe();
  }

  @Post('system/queues/:name/retry')
  @RequirePlatformRole('ADMIN')
  @HttpCode(200)
  @ZodResponse({ type: PlatformRetryDto })
  retryQueue(@Param('name') name: string): Promise<{ retried: number }> {
    if (!QUEUE_NAME.test(name)) {
      throw new PlatformTargetNotFoundError();
    }

    return this.actions.retryQueue(name);
  }
}

@PlatformRoutes('Platform')
@Controller('platform/organizations')
export class PlatformOrganizationsController {
  constructor(
    private readonly reads: PlatformReadService,
    private readonly organizations: PlatformOrganizationsRepository,
    private readonly actions: PlatformActionsService,
  ) {}

  @Get()
  @ZodResponse({ type: PlatformOrganizationListDto })
  list(@Query() query: PlatformListOrganizationsQueryDto): Promise<PlatformOrganizationList> {
    return this.organizations.listOrganizations(query);
  }

  @Get(':id')
  @ZodResponse({ type: PlatformOrganizationDetailDto })
  find(@Param('id', TargetIdPipe) id: string): Promise<PlatformOrganizationDetail> {
    return this.reads.organization(id);
  }

  @Post(':id/suspend')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  suspend(
    @Param('id', TargetIdPipe) id: string,
    @Body() { reason }: PlatformReasonDto,
  ): Promise<void> {
    return this.actions.suspendOrganization(id, reason);
  }

  @Post(':id/reinstate')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  reinstate(@Param('id', TargetIdPipe) id: string): Promise<void> {
    return this.actions.reinstateOrganization(id);
  }

  /** Support can keep notes, which is most of what support does. */
  @Post(':id/notes')
  @ZodResponse({ status: 201, type: PlatformNoteDto })
  addNote(
    @Param('id', TargetIdPipe) id: string,
    @Body() { body }: PlatformNoteInputDto,
  ): Promise<PlatformNote> {
    return this.actions.addNote(id, body);
  }
}

@PlatformRoutes('Platform')
@Controller('platform/events')
export class PlatformEventsController {
  constructor(
    private readonly organizations: PlatformOrganizationsRepository,
    private readonly actions: PlatformActionsService,
  ) {}

  @Get()
  @ZodResponse({ type: PlatformEventListDto })
  list(@Query() query: PlatformListEventsQueryDto): Promise<PlatformEventList> {
    return this.organizations.listEvents(query);
  }

  @Post(':id/discovery')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  decide(
    @Param('id', TargetIdPipe) id: string,
    @Body() decision: PlatformDiscoveryDecisionDto,
  ): Promise<void> {
    return this.actions.decideDiscovery(id, decision);
  }

  @Post(':id/take-down')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  takeDown(
    @Param('id', TargetIdPipe) id: string,
    @Body() { reason }: PlatformReasonDto,
  ): Promise<void> {
    return this.actions.takeDownEvent(id, reason);
  }

  @Post(':id/restore')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  restore(@Param('id', TargetIdPipe) id: string): Promise<void> {
    return this.actions.restoreEvent(id);
  }
}

@PlatformRoutes('Platform')
@Controller('platform/users')
export class PlatformUsersController {
  constructor(
    private readonly reads: PlatformReadService,
    private readonly people: PlatformPeopleRepository,
    private readonly actions: PlatformActionsService,
  ) {}

  @Get()
  @ZodResponse({ type: PlatformUserListDto })
  list(@Query() query: PlatformListUsersQueryDto): Promise<PlatformUserList> {
    return this.people.listUsers(query);
  }

  @Get(':id')
  @ZodResponse({ type: PlatformUserDetailDto })
  find(@Param('id', TargetIdPipe) id: string): Promise<PlatformUserDetail> {
    return this.reads.user(id);
  }

  /** Signing someone out is what support does first for a stolen laptop, so support may. */
  @Post(':id/sign-out')
  @HttpCode(200)
  @ZodResponse({ type: PlatformSessionsEndedDto })
  signOut(@Param('id', TargetIdPipe) id: string): Promise<{ sessions: number }> {
    return this.actions.revokeSessions(id);
  }

  @Post(':id/disable')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  disable(
    @Param('id', TargetIdPipe) id: string,
    @Body() { reason }: PlatformReasonDto,
  ): Promise<void> {
    return this.actions.disableUser(id, reason);
  }

  @Post(':id/enable')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  enable(@Param('id', TargetIdPipe) id: string): Promise<void> {
    return this.actions.enableUser(id);
  }

  @Post(':id/reset-two-factor')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  resetTwoFactor(
    @Param('id', TargetIdPipe) id: string,
    @Body() { reason }: PlatformReasonDto,
  ): Promise<void> {
    return this.actions.resetTwoFactor(id, reason);
  }

  @Put(':id/platform-role')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  setRole(
    @Param('id', TargetIdPipe) id: string,
    @Body() { role, reason }: PlatformRoleChangeDto,
  ): Promise<void> {
    return this.actions.setPlatformRole(id, role, reason);
  }
}
