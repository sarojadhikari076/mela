import { Module } from '@nestjs/common';

import { FamilyBookingsModule } from '../bookings/index.js';
import { OccasionReachModule } from '../occasions/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';

import { FamilyPages } from './application/family-pages.js';
import { FamilyReach } from './application/family-reach.js';
import { DelegatesRepository } from './infrastructure/delegates.repository.js';

/**
 * The family's way in, for `hosts` itself and the family pack's other modules (P2d's `gifts`,
 * decision 950): who a proved number is on a booking, decided afresh on every request from its
 * function's members (decision 1118), in the booking's venue. No routes, as `FamilyBookingsModule` has none, so importing it adds no door of
 * its own; one instance of each, which `HostsModule` imports rather than provides (decision 914).
 */
@Module({
  imports: [FamilyBookingsModule, OccasionReachModule, PlatformSettingsModule],
  providers: [FamilyPages, FamilyReach, DelegatesRepository],
  exports: [DelegatesRepository, FamilyPages, FamilyReach],
})
export class FamilyAccessModule {}
