import { Controller, Get, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { auditListSchema, listAuditQuerySchema } from '@ticketpulse/contracts';
import type { AuditList } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireAbility } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { AuditRepository } from '../infrastructure/audit.repository.js';

class AuditListDto extends createZodDto(auditListSchema) {}
class ListAuditQueryDto extends createZodDto(listAuditQuerySchema) {}

/** Read only. Nothing in the API can change an entry, and the database refuses it anyway. */
@ApiTags('Audit')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@Controller('organizations/:orgId/audit-log')
export class AuditController {
  constructor(private readonly audit: AuditRepository) {}

  @Get()
  @RequireAbility('read', 'AuditEntry')
  @ZodResponse({ type: AuditListDto })
  list(@Query() query: ListAuditQueryDto): Promise<AuditList> {
    return this.audit.list(query);
  }
}
