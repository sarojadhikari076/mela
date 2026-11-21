import { Module } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';

import { MyDevicesController } from './api/my-devices.controller.js';
import { Pushes } from './application/pushes.js';
import { DevicesRepository } from './infrastructure/devices.repository.js';
import { pushTransportFrom } from './infrastructure/push-transport-from.js';
import { PushTransport } from './infrastructure/push-transport.js';

/**
 * Sending pushes (decision 1001): the phones, and the way to them. No routes, so the worker's
 * modules that decide who hears what import it without loading HTTP code.
 */
@Module({
  providers: [
    DevicesRepository,
    Pushes,
    { provide: PushTransport, inject: [EnvService], useFactory: pushTransportFrom },
  ],
  exports: [DevicesRepository, Pushes],
})
export class PushModule {}

/**
 * The `notifications` module (doc 05): each person's phones for push. Who is told what stays with
 * the module that knows it, as team emails stay with `organizations` (decision 255).
 */
@Module({
  imports: [PushModule],
  controllers: [MyDevicesController],
})
export class NotificationsModule {}
