import { FAMILY_TOKEN_HEADER, familySessionSchema, problemSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';

import { EnvService } from '#core/config/env.service.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { Clock } from '#core/time/clock.js';

import { signFamilySession } from '../../src/modules/hosts/domain/family-session.js';
import { FAMILY_CODE_REQUESTED_TOPIC } from '../../src/modules/hosts/index.js';

import type { FakeSms } from './fake-sms.js';
import type { familyCodeHandler } from './handlers.js';

type FamilyDoorArgs = {
  app: () => INestApplication<App>;
  sms: () => FakeSms;
  handler: () => ReturnType<typeof familyCodeHandler>;
};

type Method = 'post' | 'put' | 'patch' | 'delete';

/**
 * The family's way in, for the family pack's tests (P2a's flow, decision 922): ask for a code as
 * the page does, run the worker's job, type the code back, and call `/v1/family` with the proof.
 */
export class FamilyDoor {
  constructor(private readonly args: FamilyDoorArgs) {}

  http = () => request(this.args.app().getHttpServer());

  codeOf = (body: unknown) => problemSchema.parse(body).code;

  /** Proves a Nepali mobile with the code texted to it, and returns the browser's proof. */
  prove = async (mobile: string): Promise<string> => {
    await this.http().post('/v1/family/codes').send({ phone: mobile, country: 'NP' }).expect(202);

    const queued = await this.args
      .app()
      .get(PrismaService)
      .outboxEvent.findFirstOrThrow({
        // This number's own request: files run side by side on one database.
        where: {
          topic: FAMILY_CODE_REQUESTED_TOPIC,
          payload: { path: ['phone'], equals: `+977${mobile}` },
        },
        orderBy: { id: 'desc' },
      });

    await this.args.handler().handle(queued.payload);

    const code = this.args.sms().codeFor(mobile) ?? '';
    const session = await this.http()
      .post('/v1/family/sessions')
      .send({ phone: mobile, country: 'NP', code })
      .expect(200);

    return familySessionSchema.parse(session.body).token;
  };

  /** A proof for a number as the API would have signed it `hoursAgo`, still within its week. */
  provedHoursAgo = (mobile: string, hoursAgo: number): string => {
    const app = this.args.app();
    const at = new Date(app.get(Clock).now().getTime() - hoursAgo * 3_600_000);

    return signFamilySession(`+977${mobile}`, at, app.get(EnvService).get('TICKET_SIGNING_SECRET'))
      .token;
  };

  as = (token: string) => ({
    get: (path: string) => this.http().get(`/v1/family${path}`).set(FAMILY_TOKEN_HEADER, token),
    send: (method: Method, path: string, body?: object) =>
      this.http()[method](`/v1/family${path}`).set(FAMILY_TOKEN_HEADER, token).send(body),
  });
}
