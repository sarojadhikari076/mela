import {
  organizerCheckSchema,
  prepareDocumentSchema,
  preparedDocumentSchema,
  saveOrganizerCheckSchema,
  type OrganizerCheck,
  type PreparedDocument,
} from '@mela/contracts';
import { Body, Controller, Get, Headers, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiCookieAuth, ApiHeader, ApiParam, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequireAbility } from '#core/authorization/policy.js';
import { parseVersion } from '#core/http/if-match.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { OrganizerChecksService } from '../application/organizer-checks.service.js';

class OrganizerCheckDto extends createZodDto(organizerCheckSchema) {}
class SaveOrganizerCheckDto extends createZodDto(saveOrganizerCheckSchema) {}
class PrepareDocumentDto extends createZodDto(prepareDocumentSchema) {}
class PreparedDocumentDto extends createZodDto(preparedDocumentSchema) {}

const OK = 200;

/**
 * Who the organiser is and where Mela pays them (decision 464). The owner fills it in, because
 * doc 03 keeps payouts with the owner; admins and finance read it, without the account number.
 */
@ApiTags('Payouts')
@ApiCookieAuth()
@ApiParam({ name: 'orgId', type: String })
@Controller('organizations/:orgId/payout-check')
export class OrganizerCheckController {
  constructor(private readonly checks: OrganizerChecksService) {}

  @Get()
  @RequireAbility('read', 'PayoutAccount')
  @ZodResponse({ type: OrganizerCheckDto })
  get(): Promise<OrganizerCheck> {
    return this.checks.get();
  }

  @Put()
  @RequireAbility('write', 'PayoutAccount')
  @ApiHeader({
    name: 'If-Match',
    required: true,
    description: 'The version being edited; 0 for none',
  })
  @ZodResponse({ type: OrganizerCheckDto })
  @ApiProblems('forbidden', 'conflict', 'preconditionRequired')
  save(
    @Body() body: SaveOrganizerCheckDto,
    @Headers('if-match') ifMatch: string | undefined,
  ): Promise<OrganizerCheck> {
    return this.checks.save(body, parseVersion(ifMatch));
  }

  /** A link to upload one document to, straight to private storage. */
  @Post('documents')
  @RequireAbility('write', 'PayoutAccount')
  @ZodResponse({ status: 201, type: PreparedDocumentDto })
  prepare(@Body() body: PrepareDocumentDto): Promise<PreparedDocument> {
    return this.checks.prepareDocument(body);
  }

  @Post('documents/:documentId/confirm')
  @HttpCode(OK)
  @RequireAbility('write', 'PayoutAccount')
  @ZodResponse({ status: OK, type: OrganizerCheckDto })
  @ApiProblems('forbidden', 'notFound', 'conflict')
  confirm(@Param('documentId') documentId: string): Promise<OrganizerCheck> {
    return this.checks.confirmDocument(documentId);
  }

  @Post('submit')
  @HttpCode(OK)
  @RequireAbility('write', 'PayoutAccount')
  @ZodResponse({ status: OK, type: OrganizerCheckDto })
  @ApiProblems('forbidden', 'conflict', 'unprocessable')
  submit(): Promise<OrganizerCheck> {
    return this.checks.submit();
  }
}
