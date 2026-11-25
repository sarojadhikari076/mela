import { Module } from '@nestjs/common';

import { BotCheckService } from '#core/bot-check/bot-check.service.js';
import { OccasionMemberLookup } from '#core/occasion-scope/occasion-members.js';
import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { PlacesModule } from '../places/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';
import { TicketingModule, TicketingWorkerModule } from '../ticketing/index.js';

import { OccasionsController } from './api/occasions.controller.js';
import { CeremoniesService } from './application/ceremonies.service.js';
import { OccasionCodeHandler, OccasionCodes } from './application/occasion-codes.js';
import { OccasionsService } from './application/occasions.service.js';
import { SaaitFinderService } from './application/saait-finder.js';
import { OccasionMembersRepository } from './infrastructure/occasion-members.repository.js';
import { OccasionsRepository } from './infrastructure/occasions.repository.js';

/**
 * A family's functions (doc 24, ADR 0013): occasions, their ceremonies and their members, reached
 * with the family's proof of a number. K1.2 adds co-hosts, K1.3 moves the family pack from
 * `hosts` onto occasions. Provides the member lookup `OccasionGuard` reads.
 */
@Module({
  imports: [PlacesModule, PlatformSettingsModule, TicketingModule],
  controllers: [OccasionsController],
  providers: [
    BotCheckService,
    CeremoniesService,
    OccasionCodes,
    OccasionsRepository,
    OccasionsService,
    SaaitFinderService,
    OccasionMembersRepository,
    { provide: OccasionMemberLookup, useExisting: OccasionMembersRepository },
  ],
})
export class OccasionsModule {}

/** The worker's side: it texts the code a family starts its first function with (decision 1107). */
@Module({
  imports: [OutboxWorkerModule, TicketingWorkerModule],
  providers: [OccasionCodeHandler],
})
export class OccasionsWorkerModule {}
