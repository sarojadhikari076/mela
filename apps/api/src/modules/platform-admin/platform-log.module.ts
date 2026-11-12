import { Module } from '@nestjs/common';

import { PlatformAuditRepository } from './infrastructure/platform-audit.repository.js';

/**
 * The platform log on its own, for a module whose staff actions live with it rather than here, as
 * the organiser checks do in `payouts` (decision 464). It imports nothing, so importing it can't
 * make a cycle.
 */
@Module({
  providers: [PlatformAuditRepository],
  exports: [PlatformAuditRepository],
})
export class PlatformLogModule {}
