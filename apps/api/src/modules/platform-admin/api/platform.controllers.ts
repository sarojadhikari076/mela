import {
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
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  discoveryDecisionSchema,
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
  platformOverviewSchema,
  platformReasonSchema,
  platformRetrySchema,
  platformRoleChangeSchema,
  platformSystemSchema,
  platformUserDetailSchema,
  platformUserListSchema,
  problemSchema,
} from '@ticketpulse/contracts';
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
} from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { z } from 'zod';

import { RequirePlatformRole } from '../../../core/authorization/policy.js';
import { PlatformActionsService } from '../application/platform-actions.service.js';
import { PlatformReadService } from '../application/platform-read.service.js';
import { PlatformSystemService } from '../application/platform-system.service.js';
import { PlatformTargetNotFoundError } from '../domain/platform-errors.js';
import { PlatformAuditRepository } from '../infrastructure/platform-audit.repository.js';
import { PlatformReadRepository } from '../infrastructure/platform-read.repository.js';

class PlatformProblemDto extends createZodDto(problemSchema) {}
class PlatformOverviewDto extends createZodDto(platformOverviewSchema) {}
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
    if (!z.uuid().safeParse(value).success) {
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
const PlatformRoutes = (tag: string) => (target: object) => {
  ApiTags(tag)(target as never);
  ApiCookieAuth()(target as never);
  ApiUnauthorizedResponse({ type: PlatformProblemDto.Output })(target as never);
  ApiForbiddenResponse({ type: PlatformProblemDto.Output })(target as never);
  ApiNotFoundResponse({ type: PlatformProblemDto.Output })(target as never);
  RequirePlatformRole()(target as never);
};

@PlatformRoutes('Platform')
@Controller('platform')
export class PlatformController {
  constructor(
    private readonly reads: PlatformReadService,
    private readonly read: PlatformReadRepository,
    private readonly log: PlatformAuditRepository,
    private readonly system: PlatformSystemService,
    private readonly actions: PlatformActionsService,
  ) {}

  @Get('overview')
  @ZodResponse({ type: PlatformOverviewDto })
  overview(): Promise<PlatformOverview> {
    return this.reads.overview();
  }

  @Get('orders')
  @ZodResponse({ type: PlatformOrderListDto })
  orders(@Query() query: PlatformListOrdersQueryDto): Promise<PlatformOrderList> {
    return this.read.listOrders(query);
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
    private readonly read: PlatformReadRepository,
    private readonly actions: PlatformActionsService,
  ) {}

  @Get()
  @ZodResponse({ type: PlatformOrganizationListDto })
  list(@Query() query: PlatformListOrganizationsQueryDto): Promise<PlatformOrganizationList> {
    return this.read.listOrganizations(query);
  }

  @Get(':id')
  @ZodResponse({ type: PlatformOrganizationDetailDto })
  find(@Param('id', TargetIdPipe) id: string): Promise<PlatformOrganizationDetail> {
    return this.reads.organization(id);
  }

  @Post(':id/suspend')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  suspend(
    @Param('id', TargetIdPipe) id: string,
    @Body() { reason }: PlatformReasonDto,
  ): Promise<void> {
    return this.actions.suspendOrganization(id, reason);
  }

  @Post(':id/reinstate')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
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
    private readonly read: PlatformReadRepository,
    private readonly actions: PlatformActionsService,
  ) {}

  @Get()
  @ZodResponse({ type: PlatformEventListDto })
  list(@Query() query: PlatformListEventsQueryDto): Promise<PlatformEventList> {
    return this.read.listEvents(query);
  }

  @Post(':id/discovery')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  decide(
    @Param('id', TargetIdPipe) id: string,
    @Body() decision: PlatformDiscoveryDecisionDto,
  ): Promise<void> {
    return this.actions.decideDiscovery(id, decision);
  }

  @Post(':id/take-down')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  takeDown(
    @Param('id', TargetIdPipe) id: string,
    @Body() { reason }: PlatformReasonDto,
  ): Promise<void> {
    return this.actions.takeDownEvent(id, reason);
  }

  @Post(':id/restore')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  restore(@Param('id', TargetIdPipe) id: string): Promise<void> {
    return this.actions.restoreEvent(id);
  }
}

@PlatformRoutes('Platform')
@Controller('platform/users')
export class PlatformUsersController {
  constructor(
    private readonly reads: PlatformReadService,
    private readonly read: PlatformReadRepository,
    private readonly actions: PlatformActionsService,
  ) {}

  @Get()
  @ZodResponse({ type: PlatformUserListDto })
  list(@Query() query: PlatformListUsersQueryDto): Promise<PlatformUserList> {
    return this.read.listUsers(query);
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
  disable(
    @Param('id', TargetIdPipe) id: string,
    @Body() { reason }: PlatformReasonDto,
  ): Promise<void> {
    return this.actions.disableUser(id, reason);
  }

  @Post(':id/enable')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  enable(@Param('id', TargetIdPipe) id: string): Promise<void> {
    return this.actions.enableUser(id);
  }

  @Post(':id/reset-two-factor')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  resetTwoFactor(
    @Param('id', TargetIdPipe) id: string,
    @Body() { reason }: PlatformReasonDto,
  ): Promise<void> {
    return this.actions.resetTwoFactor(id, reason);
  }

  @Put(':id/platform-role')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  setRole(
    @Param('id', TargetIdPipe) id: string,
    @Body() { role }: PlatformRoleChangeDto,
  ): Promise<void> {
    return this.actions.setPlatformRole(id, role);
  }
}
