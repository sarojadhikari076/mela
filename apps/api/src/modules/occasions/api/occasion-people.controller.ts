import {
  newOccasionMemberSchema,
  occasionMemberChangeSchema,
  occasionMemberListSchema,
  occasionMemberSchema,
  type OccasionMember,
  type OccasionMemberList,
} from '@mela/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { ApiProblems } from '#core/http/problem-responses.js';
import { RequireOccasion } from '#core/occasion-scope/require-occasion.js';
import { ORDER_LOOKUP_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { MembersService } from '../application/members.service.js';

class NewOccasionMemberDto extends createZodDto(newOccasionMemberSchema) {}
class OccasionMemberChangeDto extends createZodDto(occasionMemberChangeSchema) {}
class OccasionMemberDto extends createZodDto(occasionMemberSchema) {}
class OccasionMemberListDto extends createZodDto(occasionMemberListSchema) {}

/** Who a function belongs to (K1.2, decision 1109): the host's co-hosts, and a co-host leaving. */
@ApiTags('Occasions')
@Controller('occasions')
export class OccasionPeopleController {
  constructor(private readonly members: MembersService) {}

  /** The host's alone, with every number: who the function belongs to. */
  @Get(':occasionId/members')
  @RequireOccasion('MEMBERS')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @Header('Cache-Control', 'no-store')
  @ZodResponse({ type: OccasionMemberListDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound')
  listMembers(@Param('occasionId') _occasionId: string): Promise<OccasionMemberList> {
    return this.members.list();
  }

  @Post(':occasionId/members')
  @RequireOccasion('MEMBERS')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ZodResponse({ status: 201, type: OccasionMemberDto })
  @ApiProblems(
    'unauthorized',
    'forbidden',
    'notFound',
    'conflict',
    'unprocessable',
    'tooManyRequests',
  )
  addMember(
    @Param('occasionId') _occasionId: string,
    @Body() body: NewOccasionMemberDto,
  ): Promise<OccasionMember> {
    return this.members.add(body);
  }

  @Patch(':occasionId/members/:memberId')
  @RequireOccasion('MEMBERS')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @ZodResponse({ type: OccasionMemberDto })
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict', 'unprocessable')
  changeMember(
    @Param('occasionId') _occasionId: string,
    @Param('memberId') memberId: string,
    @Body() body: OccasionMemberChangeDto,
  ): Promise<OccasionMember> {
    return this.members.change(memberId, body);
  }

  @Delete(':occasionId/members/:memberId')
  @RequireOccasion('MEMBERS')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('unauthorized', 'forbidden', 'notFound', 'conflict')
  removeMember(
    @Param('occasionId') _occasionId: string,
    @Param('memberId') memberId: string,
  ): Promise<void> {
    return this.members.remove(memberId);
  }

  /** A co-host taking themselves off the function. */
  @Post(':occasionId/leave')
  @RequireOccasion('VIEW')
  @Throttle(ORDER_LOOKUP_LIMIT)
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems('unauthorized', 'notFound', 'conflict')
  leave(@Param('occasionId') _occasionId: string): Promise<void> {
    return this.members.leave();
  }
}
