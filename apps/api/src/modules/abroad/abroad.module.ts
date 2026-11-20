import { Module } from '@nestjs/common';

import { BotCheckService } from '#core/bot-check/bot-check.service.js';

import { FamilyBookingsModule } from '../bookings/index.js';
import { FamilyAccessModule } from '../hosts/index.js';
import { MediaModule } from '../media/index.js';

import { AbroadController } from './api/abroad.controller.js';
import { FamilyAbroadController } from './api/family-abroad.controller.js';
import { AbroadHost } from './application/abroad-host.service.js';
import { AbroadPages } from './application/abroad-pages.service.js';
import { AbroadPrivacy } from './application/abroad-privacy.js';
import { AbroadRepository } from './infrastructure/abroad.repository.js';

/**
 * The page from abroad (doc 22, P2e; decision 958): a family's public page for relatives who
 * can't come, its blessings and the hall's screen, managed by the host through `hosts`' family
 * access and read by anyone with its link. No venue role reaches it.
 */
@Module({
  imports: [FamilyAccessModule, FamilyBookingsModule, MediaModule],
  controllers: [AbroadController, FamilyAbroadController],
  providers: [AbroadHost, AbroadPages, AbroadRepository, BotCheckService],
})
export class AbroadModule {}

/** What the privacy module reaches of it: erasing a family's page with its booking. No routes. */
@Module({
  imports: [MediaModule],
  providers: [AbroadPrivacy, AbroadRepository],
  exports: [AbroadPrivacy],
})
export class AbroadPrivacyModule {}
