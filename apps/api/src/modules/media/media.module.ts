import { Module } from '@nestjs/common';

import { MediaService } from './application/media.service.js';
import { MediaRepository } from './infrastructure/media.repository.js';
import { ObjectStorage } from './infrastructure/object-storage.js';

/** Has no routes. An image belongs to something, so the events module exposes them. */
@Module({
  providers: [MediaRepository, MediaService, ObjectStorage],
  exports: [MediaService, ObjectStorage],
})
export class MediaModule {}
