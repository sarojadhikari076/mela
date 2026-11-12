import {
  complaintReceiptSchema,
  createComplaintSchema,
  type ComplaintReceipt,
} from '@mela/contracts';
import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { ISSUE_REPORT_LIMIT } from '#core/rate-limit/rate-limit.module.js';

import { ComplaintsService } from '../application/complaints.service.js';

class CreateComplaintDto extends createZodDto(createComplaintSchema) {}
class ComplaintReceiptDto extends createZodDto(complaintReceiptSchema) {}

/** Public, because buyers have no accounts; held to the same abuse limit as a report (501). */
@ApiTags('Complaints')
@ApiProblems('conflict')
@Controller('complaints')
export class ComplaintsController {
  constructor(private readonly complaints: ComplaintsService) {}

  @Post()
  @Public()
  @Throttle(ISSUE_REPORT_LIMIT)
  @ZodResponse({ status: 201, type: ComplaintReceiptDto })
  submit(@Body() input: CreateComplaintDto): Promise<ComplaintReceipt> {
    return this.complaints.submit(input);
  }
}
