import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { MEDIA_SWEEP_QUEUE, MediaSweepProcessor } from './application/media-sweep.processor.js';
import { MediaSweep } from './application/media-sweep.service.js';
import { ObjectStorage } from './infrastructure/object-storage.js';

/** The worker's side of images: clearing away the ones nobody uses. */
@Module({
  imports: [BullModule.registerQueue({ name: MEDIA_SWEEP_QUEUE })],
  providers: [MediaSweep, MediaSweepProcessor, ObjectStorage],
})
export class MediaWorkerModule {}
