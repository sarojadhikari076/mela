import { Module } from '@nestjs/common';

import { EmailSender } from '#core/email/email-sender.js';
import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { IdentityModule } from '../identity/index.js';
import { OrganizationsModule } from '../organizations/index.js';

import { PlatformNoticesHandler } from './application/platform-notices.handler.js';

/**
 * The worker's side of the platform console: the emails that tell somebody staff acted on their
 * organisation, their event or their account. No controllers, so no HTTP code loads here.
 */
@Module({
  imports: [IdentityModule, OrganizationsModule, OutboxWorkerModule],
  providers: [EmailSender, PlatformNoticesHandler],
})
export class PlatformAdminWorkerModule {}
