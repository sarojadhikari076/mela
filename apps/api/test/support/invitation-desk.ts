import { randomUUID } from 'node:crypto';

import {
  familyGuestsSchema,
  householdSchema,
  inviteLinkSchema,
  sentInvitationsSchema,
  type HouseholdView,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import type { App } from 'supertest/types.js';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { OccasionContext } from '#core/occasion-scope/occasion-context.js';
import { Clock } from '#core/time/clock.js';

import { AccountsReaching, InvitedAccounts } from '../../src/modules/buyers/index.js';
import {
  GuestFunctions,
  GuestTexts,
  HOUSEHOLD_INVITATION_TOPIC,
  householdInvitationSchema as invitationJobSchema,
  InvitationDelivery,
} from '../../src/modules/hosts/index.js';
import { HouseholdsRepository } from '../../src/modules/hosts/infrastructure/households.repository.js';
import { PersonalPreferences } from '../../src/modules/identity/index.js';
import { Pushes } from '../../src/modules/notifications/index.js';
import { DevicesRepository } from '../../src/modules/notifications/infrastructure/devices.repository.js';
import { OccasionFacts } from '../../src/modules/occasions/index.js';

import { fakeEmails } from './emails.js';
import { NO_REGISTRY } from './handlers.js';
import type { OccasionDoor } from './occasion-door.js';
import { FakeExpo } from './push-desk.js';

type InvitationDeskArgs = { app: () => INestApplication<App>; door: OccasionDoor };

type NewHousehold = { name?: string; phone?: string; email?: string };

/** The key a household's link carries after the `#`. */
export const keyOf = (link: string) => new URL(link).hash.slice(1);

export const anAddress = () => `${randomUUID()}@example.com`;

/**
 * What ADR 0015's invitation tests do: start a function at home, add its households, press "Send
 * invitations", and deliver what that queued as the worker would, through the worker's own
 * `InvitationDelivery` on the HTTP app's services, with emails and pushes recorded here. Methods
 * are arrows, so a test can take them out of the desk.
 */
export class InvitationDesk {
  readonly emails = fakeEmails();
  readonly expo = new FakeExpo();

  constructor(private readonly args: InvitationDeskArgs) {}

  private readonly prisma = () => this.args.app().get(PrismaService);

  /** A puja at home the host starts, twenty days out, in the first local level's ward 4. */
  puja = async (hostMobile = this.args.door.newMobile()) => {
    const token = await this.args.door.prove(hostMobile);
    const { id: localLevelId } = await this.prisma().localLevel.findFirstOrThrow({
      orderBy: { id: 'asc' },
    });
    const response = await this.args.door
      .as(token)
      .send('post', '', {
        kind: 'PUJA',
        title: 'Satyanarayan puja',
        setting: 'HOME',
        place: { localLevelId, ward: 4 },
        date: this.args.door.dayFromNow(20),
      })
      .expect(201);

    return { token, occasionId: (response.body as { id: string }).id, localLevelId };
  };

  add = async (
    token: string,
    occasionId: string,
    { name = 'Thapa family', phone = '', email = '' }: NewHousehold = {},
  ): Promise<HouseholdView> => {
    const response = await this.args.door
      .as(token)
      .send('post', `/${occasionId}/households`, { name, invited: 4, phone, country: 'NP', email })
      .expect(201);

    return householdSchema.parse(response.body);
  };

  /** A co-host with these permissions, and their proof. */
  coHost = async (token: string, occasionId: string, permissions: string[]) => {
    const mobile = this.args.door.newMobile();

    await this.args.door
      .as(token)
      .send('post', `/${occasionId}/members`, {
        name: 'Ram Mama',
        phone: mobile,
        country: 'NP',
        permissions,
      })
      .expect(201);

    return this.args.door.prove(mobile);
  };

  /** "Send invitations", as the guest list presses it. */
  send = (token: string, occasionId: string, body: object = {}) =>
    this.args.door.as(token).send('post', `/${occasionId}/invitations`, body);

  sent = async (token: string, occasionId: string, body: object = {}) =>
    sentInvitationsSchema.parse((await this.send(token, occasionId, body).expect(202)).body);

  /** The jobs queued for one function: files run side by side on one database. */
  queued = (occasionId: string) =>
    this.prisma().outboxEvent.findMany({
      where: {
        topic: HOUSEHOLD_INVITATION_TOPIC,
        payload: { path: ['occasionId'], equals: occasionId },
      },
      orderBy: { createdAt: 'asc' },
    });

  queuedHouseholds = async (occasionId: string) =>
    (await this.queued(occasionId)).map(
      ({ payload }) => invitationJobSchema.parse(payload).householdId,
    );

  /** The worker's delivery of one job, as `support/handlers.ts` builds the other handlers. */
  deliverJob = (payload: unknown): Promise<void> => {
    const app = this.args.app();
    const strict = { strict: false };

    return new InvitationDelivery(
      NO_REGISTRY,
      app.get(GuestFunctions, strict),
      app.get(OccasionFacts, strict),
      app.get(HouseholdsRepository, strict),
      new InvitedAccounts(
        new AccountsReaching(this.prisma()),
        app.get(PersonalPreferences, strict),
        new Pushes(app.get(DevicesRepository, strict), this.expo, app.get(Clock)),
      ),
      app.get(GuestTexts, strict),
      this.emails.sender,
      app.get(OccasionContext, strict),
      app.get(ClsService, strict),
      app.get(EnvService, strict),
      app.get(Clock, strict),
    ).deliver(payload);
  };

  /** Delivers what waits for one function as the worker would, each job once, and returns them. */
  deliver = async (occasionId: string) => {
    const waiting = (await this.queued(occasionId)).filter(
      ({ publishedAt }) => publishedAt === null,
    );

    await this.prisma().outboxEvent.updateMany({
      where: { id: { in: waiting.map(({ id }) => id) } },
      data: { publishedAt: new Date() },
    });

    for (const { payload } of waiting) {
      await this.deliverJob(payload);
    }

    return waiting.map(({ payload }) => payload);
  };

  /** A household as the family's guest list shows it. */
  householdOn = async (token: string, occasionId: string, householdId: string) => {
    const response = await this.args.door.as(token).get(`/${occasionId}/guests`).expect(200);

    return familyGuestsSchema.parse(response.body).households.find(({ id }) => id === householdId);
  };

  howSent = (householdId: string) =>
    this.prisma().household.findUniqueOrThrow({
      where: { id: householdId },
      select: { invitedAt: true, invitedVia: true },
    });

  emailsTo = (address: string) => this.emails.sent.filter(({ to }) => to === address);

  /** The function's public invitation, as the family asks for it to share. */
  inviteLink = async (token: string, occasionId: string) =>
    inviteLinkSchema.parse(
      (await this.args.door.as(token).send('post', `/${occasionId}/invite-link`).expect(200)).body,
    );
}
