import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';

import { BotCheckService } from '#core/bot-check/bot-check.service.js';
import { OccasionMemberLookup } from '#core/occasion-scope/occasion-members.js';
import { OutboxWorkerModule } from '#core/outbox/outbox-worker.module.js';

import { PlacesModule } from '../places/index.js';
import { PlatformSettingsModule } from '../platform-settings/index.js';
import { TicketingModule, TicketingWorkerModule } from '../ticketing/index.js';

import { OccasionMoneyController } from './api/occasion-money.controller.js';
import { OccasionPeopleController } from './api/occasion-people.controller.js';
import { OccasionPlanController } from './api/occasion-plan.controller.js';
import { OccasionsController } from './api/occasions.controller.js';
import { CeremoniesService } from './application/ceremonies.service.js';
import { MembersService } from './application/members.service.js';
import { MoneyService } from './application/money.service.js';
import { OccasionCodeHandler, OccasionCodes } from './application/occasion-codes.js';
import { OccasionFacts } from './application/occasion-facts.js';
import { OccasionReach } from './application/occasion-reach.js';
import { OccasionsService } from './application/occasions.service.js';
import { PlanReminders } from './application/plan-reminders.js';
import {
  PLAN_REMINDERS_QUEUE,
  PlanRemindersProcessor,
} from './application/plan-reminders.processor.js';
import { PlanService } from './application/plan.service.js';
import { SaaitFinderService } from './application/saait-finder.js';
import { MembersRepository } from './infrastructure/members.repository.js';
import { MoneyRepository } from './infrastructure/money.repository.js';
import { OccasionMembersRepository } from './infrastructure/occasion-members.repository.js';
import { OccasionsRepository } from './infrastructure/occasions.repository.js';
import { PlanRepository } from './infrastructure/plan.repository.js';

/**
 * Whether a number belongs to any function, and who it is on one: for `buyers`' sessions, the
 * family pack's way in (decision 1118) and every route `OccasionGuard` keeps; and what a function
 * no venue booked is, for its guests and passes (decision 1121). No routes, so
 * importing it adds no door of its own.
 */
@Module({
  providers: [
    OccasionFacts,
    OccasionReach,
    OccasionMembersRepository,
    { provide: OccasionMemberLookup, useExisting: OccasionMembersRepository },
  ],
  exports: [OccasionFacts, OccasionReach, OccasionMemberLookup],
})
export class OccasionReachModule {}

/**
 * A family's functions (doc 24, ADR 0013): occasions, their ceremonies and their members, reached
 * with the family's proof of a number. K1.2 adds co-hosts, K1.3 moves the family pack from
 * `hosts` onto occasions. The member lookup `OccasionGuard` reads comes from `OccasionReachModule`.
 */
@Module({
  imports: [OccasionReachModule, PlacesModule, PlatformSettingsModule, TicketingModule],
  controllers: [
    OccasionsController,
    OccasionPeopleController,
    OccasionPlanController,
    OccasionMoneyController,
  ],
  providers: [
    BotCheckService,
    CeremoniesService,
    MembersRepository,
    MembersService,
    MoneyRepository,
    MoneyService,
    OccasionCodes,
    OccasionsRepository,
    OccasionsService,
    PlanRepository,
    PlanService,
    SaaitFinderService,
  ],
})
export class OccasionsModule {}

/**
 * The worker's side: it texts the code a family starts its first function with (decision 1107),
 * and writes the plan's morning reminders (decision 1116).
 */
@Module({
  imports: [
    BullModule.registerQueue({ name: PLAN_REMINDERS_QUEUE }),
    OutboxWorkerModule,
    TicketingWorkerModule,
  ],
  providers: [OccasionCodeHandler, OccasionReach, PlanReminders, PlanRemindersProcessor],
})
export class OccasionsWorkerModule {}
