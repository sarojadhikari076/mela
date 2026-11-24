import {
  listPlatformVendorInterestQuerySchema,
  platformVendorInterestListSchema,
  type PlatformVendorInterestList,
} from '@mela/contracts';
import { Controller, Get, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { RequirePlatformRole } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { PlatformVendorInterestService } from '../application/platform-vendor-interest.service.js';

class VendorInterestListDto extends createZodDto(platformVendorInterestListSchema) {}
class VendorInterestQueryDto extends createZodDto(listPlatformVendorInterestQuerySchema) {}

/** The vendor waitlist, read by staff while the owner calls each vendor back (decision 1104). */
@ApiTags('Platform')
@ApiCookieAuth()
@ApiProblems('unauthorized', 'forbidden')
@RequirePlatformRole()
@Controller('platform/vendor-interest')
export class PlatformVendorInterestController {
  constructor(private readonly interest: PlatformVendorInterestService) {}

  @Get()
  @ZodResponse({ type: VendorInterestListDto })
  list(@Query() query: VendorInterestQueryDto): Promise<PlatformVendorInterestList> {
    return this.interest.list(query);
  }
}
