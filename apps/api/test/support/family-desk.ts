import {
  FAMILY_TOKEN_HEADER,
  INVITE_TOKEN_HEADER,
  familyBookingSchema,
  familySessionSchema,
  problemSchema,
  type BookingView,
} from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { PrismaService } from '#core/database/prisma.service.js';

import { FAMILY_CODE_REQUESTED_TOPIC } from '../../src/modules/hosts/index.js';

import type { Account } from './accounts.js';
import type { FakeSms } from './fake-sms.js';
import type { familyCodeHandler } from './handlers.js';
import type { BookingDesk, Venue } from './venue-bookings.js';

type FamilyDeskArgs = {
  app: () => INestApplication<App>;
  sms: () => FakeSms;
  handler: () => ReturnType<typeof familyCodeHandler>;
  desk: BookingDesk;
  venue: () => Venue;
  owner: () => Account;
};

/**
 * What the family pack's tests do through the API (doc 22, P2): hold a booking for a mobile, prove
 * the mobile with the code texted to it as the family's page does, and call the family's routes
 * with that proof, or a household's with its invitation's key. Methods are arrows, so a test can
 * take them out of the desk.
 */
export class FamilyDesk {
  constructor(private readonly args: FamilyDeskArgs) {}

  http = () => request(this.args.app().getHttpServer());

  e164 = (mobile: string) => `+977${mobile}`;

  codeOf = (body: unknown) => problemSchema.parse(body).code;

  /** A booking held for `mobile` at a venue, on a fresh evening in its first hall. */
  heldFor = (mobile: string | null, at = this.args.venue(), account = this.args.owner()) =>
    this.args.desk.logEnquiry(
      at.id,
      {
        phone: mobile ?? '',
        slot: { hallId: at.hallA, shiftId: at.evening, date: this.args.desk.freshDate() },
        then: 'HOLD',
      },
      account,
    );

  /** Asks for a code as the page does, then runs the worker's job on what the API queued. */
  askCode = async (mobile: string): Promise<void> => {
    await this.http().post('/v1/family/codes').send({ phone: mobile, country: 'NP' }).expect(202);

    const queued = await this.args
      .app()
      .get(PrismaService)
      .outboxEvent.findFirstOrThrow({
        // This number's own request: files run side by side on one database.
        where: {
          topic: FAMILY_CODE_REQUESTED_TOPIC,
          payload: { path: ['phone'], equals: this.e164(mobile) },
        },
        orderBy: { id: 'desc' },
      });

    await this.args.handler().handle(queued.payload);
  };

  /** Proves `mobile` with the code texted to it, and returns the browser's proof. */
  prove = async (mobile: string): Promise<string> => {
    await this.askCode(mobile);

    const code = this.args.sms().codeFor(mobile) ?? '';
    const answer = await this.http()
      .post('/v1/family/sessions')
      .send({ phone: mobile, country: 'NP', code })
      .expect(200);

    return familySessionSchema.parse(answer.body).token;
  };

  asFamily = (token: string) => ({
    get: (path: string) => this.http().get(`/v1/family${path}`).set(FAMILY_TOKEN_HEADER, token),
    send: (method: 'post' | 'put' | 'patch' | 'delete', path: string, body?: object) =>
      this.http()[method](`/v1/family${path}`).set(FAMILY_TOKEN_HEADER, token).send(body),
  });

  pageOf = async (token: string, booking: BookingView) =>
    familyBookingSchema.parse(
      (await this.asFamily(token).get(`/bookings/${booking.id}`).expect(200)).body,
    );

  /** A delegate of the host's, with the permissions given. */
  trust = (token: string, booking: BookingView, mobile: string, permissions: string[]) =>
    this.asFamily(token)
      .send('post', `/bookings/${booking.id}/delegates`, {
        name: 'Ram Mama',
        phone: mobile,
        country: 'NP',
        permissions,
      })
      .expect(201);

  /** A household's invitation, by the link the family shares: its id and the key after `#`. */
  invitation = (link: string) => {
    const url = new URL(link);
    const id = url.pathname.split('/').at(-1) ?? '';
    const key = url.hash.slice(1);

    return {
      id,
      get: () => this.http().get(`/v1/household-invitations/${id}`).set(INVITE_TOKEN_HEADER, key),
      answer: (count: number) =>
        this.http()
          .put(`/v1/household-invitations/${id}/rsvp`)
          .set(INVITE_TOKEN_HEADER, key)
          .send({ count }),
    };
  };
}
