import { deviceSchema, registerDeviceSchema, type DeviceView } from '@mela/contracts';
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiCookieAuth, ApiTags } from '@nestjs/swagger';
import { Session, type UserSession } from '@thallesp/nestjs-better-auth';
import { createZodDto, ZodResponse } from 'nestjs-zod';

import { Authenticated } from '#core/authorization/policy.js';
import { ApiProblems } from '#core/http/problem-responses.js';
import { Clock } from '#core/time/clock.js';

import { DevicesRepository } from '../infrastructure/devices.repository.js';

class RegisterDeviceDto extends createZodDto(registerDeviceSchema) {}
class DeviceDto extends createZodDto(deviceSchema) {}

/**
 * The phone the signed-in session's app runs on, for push (decision 1001). The session in the
 * cookie names whose phone it is. There is no route to remove one: it goes with its session, so
 * signing out on the phone, or from anywhere else, stops its pushes.
 */
@ApiTags('Notifications')
@ApiCookieAuth()
@ApiProblems('unauthorized')
@Controller('me/devices')
export class MyDevicesController {
  constructor(
    private readonly devices: DevicesRepository,
    private readonly clock: Clock,
  ) {}

  /** Registers this phone, or marks it seen with its token and language as they now are. */
  @Post()
  @Authenticated()
  @HttpCode(200)
  @ZodResponse({ type: DeviceDto })
  @ApiProblems('unprocessable')
  register(
    @Session() { user, session }: UserSession,
    @Body() body: RegisterDeviceDto,
  ): Promise<DeviceView> {
    return this.devices.register(
      { userId: user.id, sessionId: session.id },
      body,
      this.clock.now(),
    );
  }
}
