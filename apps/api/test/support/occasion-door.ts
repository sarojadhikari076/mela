import { randomInt } from 'node:crypto';

import { FAMILY_TOKEN_HEADER, familySessionSchema, problemSchema } from '@mela/contracts';
import { dateInNepal } from '@mela/i18n';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { OCCASION_CODE_REQUESTED_TOPIC } from '../../src/modules/occasions/index.js';

import type { FakeSms } from './fake-sms.js';
import type { occasionCodeHandler } from './handlers.js';

type OccasionDoorArgs = {
  app: () => INestApplication<App>;
  sms: () => FakeSms;
  handler: () => ReturnType<typeof occasionCodeHandler>;
};

type Method = 'post' | 'put' | 'patch' | 'delete';

const DAY_MS = 86_400_000;

/**
 * A family's way in to its functions, for K1's tests (decision 1107): ask for a code to start one
 * as the page does, run the worker's job, type the code back at `/v1/family/sessions`, and call
 * `/v1/occasions` with the proof.
 */
export class OccasionDoor {
  constructor(private readonly args: OccasionDoorArgs) {}

  http = () => request(this.args.app().getHttpServer());

  /** A Nepal Telecom mobile no other test uses: 986 and seven digits. */
  newMobile = () => `986${String(randomInt(1_000_000, 9_999_999))}`;

  codeOf = (body: unknown) => problemSchema.parse(body).code;

  /** A day `days` from today in Nepal, by the API's own clock. */
  dayFromNow = (days: number) =>
    dateInNepal(new Date(this.args.app().get(Clock).now().getTime() + days * DAY_MS));

  /** Asks for the code as the page does, then runs the worker's job on what the API queued. */
  askCode = async (mobile: string, country = 'NP'): Promise<void> => {
    await this.http().post('/v1/occasions/codes').send({ phone: mobile, country }).expect(202);

    const queued = await this.args
      .app()
      .get(PrismaService)
      .outboxEvent.findFirstOrThrow({
        // This number's own request: files run side by side on one database.
        where: {
          topic: OCCASION_CODE_REQUESTED_TOPIC,
          payload: { path: ['phone'], string_starts_with: '+' },
          AND: [{ payload: { path: ['phone'], string_ends_with: mobile.slice(-7) } }],
        },
        orderBy: { id: 'desc' },
      });

    await this.args.handler().handle(queued.payload);
  };

  /** Proves a Nepali mobile with the code texted to start a function, and returns the proof. */
  prove = async (mobile = this.newMobile()): Promise<string> => {
    await this.askCode(mobile);

    const code = this.args.sms().codeFor(mobile) ?? '';
    const session = await this.http()
      .post('/v1/family/sessions')
      .send({ phone: mobile, country: 'NP', code })
      .expect(200);

    return familySessionSchema.parse(session.body).token;
  };

  as = (token: string) => ({
    get: (path = '') => this.http().get(`/v1/occasions${path}`).set(FAMILY_TOKEN_HEADER, token),
    send: (method: Method, path: string, body?: object) =>
      this.http()[method](`/v1/occasions${path}`).set(FAMILY_TOKEN_HEADER, token).send(body),
  });
}
