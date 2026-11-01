import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { auditListSchema, listAuditQuerySchema, problemSchema } from '@ticketpulse/contracts';
import type { AuditList } from '@ticketpulse/contracts';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireRole } from '../../../core/authorization/policy.js';
import { AuditRepository } from '../infrastructure/audit.repository.js';

class AuditListDto extends createZodDto(auditListSchema) {}
class ListAuditQueryDto extends createZodDto(listAuditQuerySchema) {}
class AuditProblemDto extends createZodDto(problemSchema) {}

/** Read only. Nothing in the API can change an entry, and the database refuses it anyway. */
@ApiTags('Audit')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@ApiUnauthorizedResponse({ type: AuditProblemDto.Output })
@ApiForbiddenResponse({ type: AuditProblemDto.Output })
@ApiNotFoundResponse({ type: AuditProblemDto.Output })
@Controller('organizations/:orgId/audit-log')
export class AuditController {
  constructor(private readonly audit: AuditRepository) {}

  @Get()
  @RequireRole('owner', 'admin')
  @ZodResponse({ type: AuditListDto })
  list(@Query() query: ListAuditQueryDto): Promise<AuditList> {
    return this.audit.list(query);
  }
}
