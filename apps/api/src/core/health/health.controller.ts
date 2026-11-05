import { Controller, Get, Res } from '@nestjs/common';
import { ApiServiceUnavailableResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { livenessSchema, readinessSchema } from '@ticketpulse/contracts';
import type { Liveness, Readiness } from '@ticketpulse/contracts';
import type { Response } from 'express';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Public } from '../authorization/policy.js';

import { HealthService } from './health.service.js';

class LivenessDto extends createZodDto(livenessSchema) {}
class ReadinessDto extends createZodDto(readinessSchema) {}

/** Probes for the host and uptime checks. These stay outside the `/v1` prefix. */
@ApiTags('Health')
@Public()
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get('live')
  @ZodResponse({ type: LivenessDto })
  live(): Liveness {
    return { status: 'ok' };
  }

  @Get('ready')
  @ZodResponse({ type: ReadinessDto })
  @ApiServiceUnavailableResponse({ type: ReadinessDto.Output })
  async ready(@Res({ passthrough: true }) response: Response): Promise<Readiness> {
    const readiness = await this.health.readiness();

    if (readiness.status === 'unavailable') {
      response.status(503);
    }

    return readiness;
  }
}
