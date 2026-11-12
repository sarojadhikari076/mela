import {
  complaintReplySchema,
  listPlatformComplaintsQuerySchema,
  platformComplaintDetailSchema,
  platformComplaintListSchema,
  platformReasonSchema,
  isUuid,
  type PlatformComplaintDetail,
  type PlatformComplaintList,
} from '@mela/contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Injectable,
  Param,
  Post,
  Query,
  type PipeTransform,
} from '@nestjs/common';
import { ApiCookieAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { z } from 'zod';

import { RequirePlatformRole } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';

import { PlatformComplaintsService } from '../application/platform-complaints.service.js';
import { PlatformTargetNotFoundError } from '../domain/platform-errors.js';

class ComplaintListDto extends createZodDto(platformComplaintListSchema) {}
class ComplaintDetailDto extends createZodDto(platformComplaintDetailSchema) {}
class ComplaintsQueryDto extends createZodDto(listPlatformComplaintsQuerySchema) {}
class ComplaintReplyDto extends createZodDto(complaintReplySchema) {}
class ComplaintAssignDto extends createZodDto(z.strictObject({ isMine: z.boolean() })) {}
class ReasonDto extends createZodDto(platformReasonSchema) {}

@Injectable()
class ComplaintIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isUuid(value)) {
      throw new PlatformTargetNotFoundError();
    }

    return value;
  }
}

/** The complaints desk, which support works as much as admins (decision 501). */
@ApiTags('Platform')
@ApiCookieAuth()
@ApiProblems('unauthorized', 'forbidden', 'notFound')
@RequirePlatformRole()
@Controller('platform/complaints')
export class PlatformComplaintsController {
  constructor(private readonly complaints: PlatformComplaintsService) {}

  @Get()
  @ZodResponse({ type: ComplaintListDto })
  list(@Query() query: ComplaintsQueryDto): Promise<PlatformComplaintList> {
    return this.complaints.list(query);
  }

  @Get(':id')
  @ZodResponse({ type: ComplaintDetailDto })
  find(@Param('id', ComplaintIdPipe) id: string): Promise<PlatformComplaintDetail> {
    return this.complaints.find(id);
  }

  @Post(':id/assign')
  @HttpCode(204)
  @ApiNoContentResponse()
  assign(
    @Param('id', ComplaintIdPipe) id: string,
    @Body() { isMine }: ComplaintAssignDto,
  ): Promise<void> {
    return this.complaints.assign(id, isMine);
  }

  @Post(':id/replies')
  @HttpCode(204)
  @ApiNoContentResponse()
  reply(
    @Param('id', ComplaintIdPipe) id: string,
    @Body() { body }: ComplaintReplyDto,
  ): Promise<void> {
    return this.complaints.reply(id, body);
  }

  @Post(':id/resolve')
  @HttpCode(204)
  @ApiNoContentResponse()
  resolve(@Param('id', ComplaintIdPipe) id: string, @Body() { reason }: ReasonDto): Promise<void> {
    return this.complaints.resolve(id, reason);
  }
}
