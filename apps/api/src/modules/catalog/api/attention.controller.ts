import { Controller, Get } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiNotFoundResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { attentionListSchema, problemSchema } from '@ticketpulse/contracts';
import type { AttentionList } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { AttentionService } from '../application/attention.service.js';

class AttentionListDto extends createZodDto(attentionListSchema) {}
class AttentionProblemDto extends createZodDto(problemSchema) {}

@ApiTags('Catalog')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: AttentionProblemDto.Output })
@ApiNotFoundResponse({ type: AttentionProblemDto.Output })
@Controller('organizations/:orgId/attention')
export class AttentionController {
  constructor(private readonly attention: AttentionService) {}

  @Get()
  @RequireRole()
  @ZodResponse({ type: AttentionListDto })
  list(): Promise<AttentionList> {
    return this.attention.list();
  }
}
