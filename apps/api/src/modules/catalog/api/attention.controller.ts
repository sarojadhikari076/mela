import { Controller, Get } from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { attentionListSchema } from '@ticketpulse/contracts';
import type { AttentionList } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireAbility } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { AttentionService } from '../application/attention.service.js';

class AttentionListDto extends createZodDto(attentionListSchema) {}

@ApiTags('Catalog')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'notFound')
@Controller('organizations/:orgId/attention')
export class AttentionController {
  constructor(private readonly attention: AttentionService) {}

  @Get()
  @RequireAbility('read', 'Attention')
  @ZodResponse({ type: AttentionListDto })
  list(): Promise<AttentionList> {
    return this.attention.list();
  }
}
