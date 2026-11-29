import {
  ceremonyInputSchema,
  ceremonySchema,
  createOccasionSchema,
  inviteLinkSchema,
  occasionCodeRequestSchema,
  occasionListSchema,
  occasionSchema,
  saaitFinderQuerySchema,
  saaitFinderSchema,
  updateOccasionSchema,
  type Ceremony,
  type InviteLink,
  type Occasion,
  type OccasionList,
  type SaaitFinder,
} from '@mela/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiAcceptedResponse, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { CLIENT_ADDRESS_HEADER } from '#core/http/client-address.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { RequireFamilyProof, RequireOccasion } from '#core/occasion-scope/require-occasion.js';
import { ORDER_LOOKUP_LIMIT, TICKET_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { CeremoniesService } from '../application/ceremonies.service.js';
import { OccasionCodes } from '../application/occasion-codes.js';
import { OccasionsService } from '../application/occasions.service.js';
import { SaaitFinderService } from '../application/saait-finder.js';

class OccasionCodeRequestDto extends createZodDto(occasionCodeRequestSchema) {}
class CreateOccasionDto extends createZodDto(createOccasionSchema) {}
class UpdateOccasionDto extends createZodDto(updateOccasionSchema) {}
class OccasionDto extends createZodDto(occasionSchema) {}
class OccasionListDto extends createZodDto(occasionListSchema) {}
class CeremonyInputDto extends createZodDto(ceremonyInputSchema) {}
class CeremonyDto extends createZodDto(ceremonySchema) {}
class SaaitFinderQueryDto extends createZodDto(saaitFinderQuerySchema) {}
class SaaitFinderDto extends createZodDto(saaitFinderSchema) {}
class InviteLinkDto extends createZodDto(inviteLinkSchema) {}

/**
 * A family's functions (doc 24, ADR 0013 as amended by decision 1105). Reached with the family's
 * proof of a number, never a venue's role or a Better Auth session: `@RequireFamilyProof` for
 * the list and a new function, `@RequireOccasion` for one function, with what the member must hold.
 */
@ApiTags('Occasions')
@Controller('occasions')
export class OccasionsController {
  constructor(
    private readonly occasions: OccasionsService,
    private readonly ceremonies: CeremoniesService,
    private readonly codes: OccasionCodes,
    private readonly saait: SaaitFinderService,
  ) {}

  /** A code to start a function with, for a number no booking knows (decision 1107). */
  @Post('codes')
  @Public()
  @Throttle(TICKET_LOOKUP_LIMIT)
  @HttpCode(202)
  @ApiAcceptedResponse()
  @ApiProblems('unprocessable', 'forbidden', 'tooManyRequests')
  requestCode(
    @Body() body: OccasionCodeRequestDto,
    @Headers(CLIENT_ADDRESS_HEADER) clientAddress: string | undefined,
  ): Promise<void> {
    return this.codes.request(body, clientAddress ?? '');
  }

  /** The kind's saait days in a stretch, for picking the day. Before `:occasionId`, which it isn't. */
  @Get('saait')
  @Public()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @Header('Cache-Control', 'public, max-age=3600')
  @ZodResponse({ type: SaaitFinderDto })
  @ApiProblems('unprocessable')
  findSaait(@Query() query: SaaitFinderQueryDto): Promise<SaaitFinder> {
    return this.saait.find(query);
  }

  @Get()
  @RequireFamilyProof()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: OccasionListDto })
  @ApiProblems('unauthorized')
  list(): Promise<OccasionList> {
    return this.occasions.list();
  }

  @Post()
  @RequireFamilyProof()
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ZodResponse({ status: 201, type: OccasionDto })
  @ApiProblems('unauthorized', 'unprocessable')
  start(@Body() body: CreateOccasionDto): Promise<Occasion> {
    return this.occasions.start(body);
  }

  @Get(':occasionId')
  @RequireOccasion('VIEW')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: OccasionDto })
  @ApiProblems('unauthorized', 'notFound')
  read(@Param('occasionId') _occasionId: string): Promise<Occasion> {
    return this.occasions.read();
  }

  @Patch(':occasionId')
  @RequireOccasion('PLAN')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ZodResponse({ type: OccasionDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
  update(
    @Param('occasionId') _occasionId: string,
    @Body() body: UpdateOccasionDto,
  ): Promise<Occasion> {
    return this.occasions.update(body);
  }

  /** The host's alone, as adding and removing co-hosts is. */
  @Post(':occasionId/cancel')
  @RequireOccasion('MEMBERS')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @HttpCode(200)
  @ZodResponse({ status: 200, type: OccasionDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict')
  cancel(@Param('occasionId') _occasionId: string): Promise<Occasion> {
    return this.occasions.cancel();
  }

  /** The public invitation to share anywhere (ADR 0015), by whoever invites the guests. */
  @Post(':occasionId/invite-link')
  @RequireOccasion('GUESTS')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @HttpCode(200)
  @ZodResponse({ status: 200, type: InviteLinkDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict')
  inviteLink(@Param('occasionId') _occasionId: string): Promise<InviteLink> {
    return this.occasions.inviteLink();
  }

  @Post(':occasionId/ceremonies')
  @RequireOccasion('PLAN')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ZodResponse({ status: 201, type: CeremonyDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
  addCeremony(
    @Param('occasionId') _occasionId: string,
    @Body() body: CeremonyInputDto,
  ): Promise<Ceremony> {
    return this.ceremonies.add(body);
  }

  @Patch(':occasionId/ceremonies/:ceremonyId')
  @RequireOccasion('PLAN')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ZodResponse({ type: CeremonyDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
  changeCeremony(
    @Param('occasionId') _occasionId: string,
    @Param('ceremonyId') ceremonyId: string,
    @Body() body: CeremonyInputDto,
  ): Promise<Ceremony> {
    return this.ceremonies.change(ceremonyId, body);
  }

  @Delete(':occasionId/ceremonies/:ceremonyId')
  @RequireOccasion('PLAN')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict')
  removeCeremony(
    @Param('occasionId') _occasionId: string,
    @Param('ceremonyId') ceremonyId: string,
  ): Promise<void> {
    return this.ceremonies.remove(ceremonyId);
  }
}
