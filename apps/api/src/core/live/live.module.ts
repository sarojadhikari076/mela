import { Global, Module } from '@nestjs/common';

import { LiveHub } from './live-hub.js';
import { LiveController } from './live.controller.js';
import { LivePublisher } from './live.publisher.js';

/** Both processes publish, because the worker settles refunds and expires holds. */
@Global()
@Module({
  providers: [LivePublisher],
  exports: [LivePublisher],
})
export class LiveModule {}

/** Only the HTTP process holds streams. */
@Module({
  controllers: [LiveController],
  providers: [LiveHub],
})
export class LiveStreamModule {}
