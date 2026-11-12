import {
  createFeeOverrideSchema,
  isUuid,
  platformOrganizationPolicySchema,
  platformReasonSchema,
  platformViewStartedSchema,
  createAnnouncementSchema,
  platformAnnouncementListSchema,
  type PlatformAnnouncementList,
  type PlatformViewStarted,
  platformSettingKeySchema,
  platformSettingListSchema,
  updateOrganizationPolicySchema,
  updatePlatformSettingSchema,
  type PlatformOrganizationPolicy,
  type PlatformSettingKey,
  type PlatformSettingList,
} from '@mela/contracts';
import {
  applyDecorators,
  Body,
  Controller,
  Get,
  HttpCode,
  Injectable,
  Param,
  Patch,
  Post,
  Put,
  type PipeTransform,
} from '@nestjs/common';
import { ApiCookieAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePlatformRole } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { PlatformSettings } from '../../platform-settings/index.js';
import { PlatformAnnouncementsService } from '../application/platform-announcements.service.js';
import { PlatformPolicyActionsService } from '../application/platform-policy-actions.service.js';
import { PlatformPolicyReadService } from '../application/platform-policy-read.service.js';
import { PlatformViewService } from '../application/platform-view.service.js';
import { PlatformTargetNotFoundError } from '../domain/platform-errors.js';

class PlatformSettingListDto extends createZodDto(platformSettingListSchema) {}
class UpdatePlatformSettingDto extends createZodDto(updatePlatformSettingSchema) {}
class PlatformOrganizationPolicyDto extends createZodDto(platformOrganizationPolicySchema) {}
class UpdateOrganizationPolicyDto extends createZodDto(updateOrganizationPolicySchema) {}
class CreateFeeOverrideDto extends createZodDto(createFeeOverrideSchema) {}
class PlatformReasonDto extends createZodDto(platformReasonSchema) {}
class PlatformViewStartedDto extends createZodDto(platformViewStartedSchema) {}
class CreateAnnouncementDto extends createZodDto(createAnnouncementSchema) {}
class PlatformAnnouncementListDto extends createZodDto(platformAnnouncementListSchema) {}

@Injectable()
class SettingKeyPipe implements PipeTransform<string, PlatformSettingKey> {
  transform(value: string): PlatformSettingKey {
    const key = platformSettingKeySchema.safeParse(value);

    if (!key.success) {
      throw new PlatformTargetNotFoundError();
    }

    return key.data;
  }
}

@Injectable()
class IdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isUuid(value)) {
      throw new PlatformTargetNotFoundError();
    }

    return value;
  }
}

/** Staff read; only admins change anything (decision 270). */
const PlatformRoutes = (): ClassDecorator =>
  applyDecorators(
    ApiTags('Platform'),
    ApiCookieAuth(),
    ApiProblems('unauthorized', 'forbidden', 'notFound'),
    RequirePlatformRole(),
  );

@PlatformRoutes()
@Controller('platform/settings')
export class PlatformSettingsController {
  constructor(
    private readonly settings: PlatformSettings,
    private readonly actions: PlatformPolicyActionsService,
  ) {}

  @Get()
  @ZodResponse({ type: PlatformSettingListDto })
  async list(): Promise<PlatformSettingList> {
    return { items: await this.settings.describe() };
  }

  /** The value is checked against the key's own schema, and the change is logged with its reason. */
  @Put(':key')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  update(
    @Param('key', SettingKeyPipe) key: PlatformSettingKey,
    @Body() { value, reason }: UpdatePlatformSettingDto,
  ): Promise<void> {
    return this.actions.updateSetting(key, value, reason);
  }
}

@PlatformRoutes()
@Controller('platform/organizations/:id')
export class PlatformOrganizationPolicyController {
  constructor(
    private readonly reads: PlatformPolicyReadService,
    private readonly actions: PlatformPolicyActionsService,
    private readonly views: PlatformViewService,
  ) {}

  /** Support may too: looking at what the organiser sees is most of helping them (499). */
  @Post('view')
  @HttpCode(201)
  @ZodResponse({ status: 201, type: PlatformViewStartedDto })
  startView(
    @Param('id', IdPipe) id: string,
    @Body() { reason }: PlatformReasonDto,
  ): Promise<PlatformViewStarted> {
    return this.views.start(id, reason);
  }

  @Get('policy')
  @ZodResponse({ type: PlatformOrganizationPolicyDto })
  policy(@Param('id', IdPipe) id: string): Promise<PlatformOrganizationPolicy> {
    return this.reads.describe(id);
  }

  @Patch('policy')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  updatePolicy(
    @Param('id', IdPipe) id: string,
    @Body() change: UpdateOrganizationPolicyDto,
  ): Promise<void> {
    return this.actions.updatePolicy(id, change);
  }

  @Post('fee-overrides')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  addFeeOverride(
    @Param('id', IdPipe) id: string,
    @Body() override: CreateFeeOverrideDto,
  ): Promise<void> {
    return this.actions.addFeeOverride(id, override);
  }

  @Post('fee-overrides/:overrideId/end')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  endFeeOverride(
    @Param('id', IdPipe) id: string,
    @Param('overrideId', IdPipe) overrideId: string,
    @Body() { reason }: PlatformReasonDto,
  ): Promise<void> {
    return this.actions.endFeeOverride(id, overrideId, reason);
  }
}

@PlatformRoutes()
@Controller('platform/view')
export class PlatformViewController {
  constructor(private readonly views: PlatformViewService) {}

  @Post('end')
  @HttpCode(204)
  @ApiNoContentResponse()
  end(): Promise<void> {
    return this.views.end();
  }
}

@PlatformRoutes()
@Controller('platform/announcements')
export class PlatformAnnouncementsController {
  constructor(private readonly announcements: PlatformAnnouncementsService) {}

  @Get()
  @ZodResponse({ type: PlatformAnnouncementListDto })
  list(): Promise<PlatformAnnouncementList> {
    return this.announcements.list();
  }

  @Post()
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  publish(@Body() input: CreateAnnouncementDto): Promise<void> {
    return this.announcements.publish(input);
  }

  /** Ends one showing now, or withdraws one not shown yet. */
  @Post(':id/end')
  @RequirePlatformRole('ADMIN')
  @HttpCode(204)
  @ApiNoContentResponse()
  end(@Param('id', IdPipe) id: string, @Body() { reason }: PlatformReasonDto): Promise<void> {
    return this.announcements.end(id, reason);
  }
}
