import {
  createVendorInterestSchema,
  vendorInterestReceiptSchema,
  type VendorInterestReceipt,
} from '@mela/contracts';
import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { ISSUE_REPORT_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { VendorInterestService } from '../application/vendor-interest.service.js';

class CreateVendorInterestDto extends createZodDto(createVendorInterestSchema) {}
class VendorInterestReceiptDto extends createZodDto(vendorInterestReceiptSchema) {}

/** Public, because vendors have no accounts yet; held to a report's abuse limit (decision 1104). */
@ApiTags('Vendors')
@ApiProblems('unprocessable')
@Controller('vendor-interest')
export class VendorInterestController {
  constructor(private readonly interest: VendorInterestService) {}

  @Post()
  @Public()
  @Throttle(ISSUE_REPORT_LIMIT)
  @ZodResponse({ status: 201, type: VendorInterestReceiptDto })
  join(@Body() input: CreateVendorInterestDto): Promise<VendorInterestReceipt> {
    return this.interest.join(input);
  }
}
