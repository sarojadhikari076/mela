import { randomUUID } from 'node:crypto';

import { FAMILY_TOKEN_HEADER, occasionSchema, problemSchema } from '@mela/contracts';
import type { INestApplication } from '@nestjs/common';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { POLICY_KEY, type Policy } from '#core/authorization/policy.js';
import { createOpenApiDocument } from '#core/http/openapi.js';

import { AccountMobiles } from './support/account-mobiles.js';
import { createAccount, type Account } from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';
import { fakeEmails } from './support/emails.js';
import { fakeSms, type FakeSms } from './support/fake-sms.js';
import { occasionCodeHandler } from './support/handlers.js';
import { OccasionDoor } from './support/occasion-door.js';

type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

const HTTP_METHODS: HttpMethod[] = ['get', 'post', 'put', 'patch', 'delete'];

type RouteUnderTest = { method: HttpMethod; path: string };

/**
 * ADR 0013's third place: every route about a function, read from the live route list so a new
 * one is covered without touching this file, refuses a request with no proof, tells a number that
 * isn't a member that nothing is there, and keeps one function's member out of every other.
 */
let app: INestApplication<App>;
let sms: FakeSms;
let handler: ReturnType<typeof occasionCodeHandler>;
let routes: RouteUnderTest[];
const door = new OccasionDoor({ app: () => app, sms: () => sms, handler: () => handler });
const mobiles = new AccountMobiles({ app: () => app, sms: () => sms });

beforeAll(async () => {
  sms = fakeSms();
  app = await createHttpApp(undefined, undefined, { sms: sms.sender });
  handler = occasionCodeHandler(app, fakeEmails().sender, sms.sender);
  routes = Object.entries(createOpenApiDocument(app).paths)
    .filter(([path]) => path.includes('{occasionId}'))
    .flatMap(([path, operations]) =>
      HTTP_METHODS.filter((method) => method in operations).map((method) => ({ method, path })),
    );
});

afterAll(async () => {
  await app.close();
});

/** The route's address for this function, every other id in it one that exists nowhere. */
const path = (route: RouteUnderTest, occasionId: string) =>
  route.path.replace('{occasionId}', occasionId).replace(/\{\w+\}/g, randomUUID());

const send = (route: RouteUnderTest, occasionId: string, token?: string) => {
  const call = request(app.getHttpServer())[route.method](path(route, occasionId));

  return token === undefined ? call : call.set(FAMILY_TOKEN_HEADER, token);
};

async function startOne(token: string): Promise<string> {
  const response = await door
    .as(token)
    .send('post', '', { kind: 'PUJA', setting: 'UNDECIDED' })
    .expect(201);

  return occasionSchema.parse(response.body).id;
}

describe('authorization across every function route (ADR 0013)', () => {
  it('finds the routes it should be testing', () => {
    expect(routes).toContainEqual({ method: 'get', path: '/v1/occasions/{occasionId}' });
    expect(routes).toContainEqual({
      method: 'patch',
      path: '/v1/occasions/{occasionId}/ceremonies/{ceremonyId}',
    });
  });

  it('gives every route about a function the family’s policy, with what it asks', () => {
    const reflector = app.get(Reflector);
    const scanner = app.get(MetadataScanner);
    const abilities = app
      .get(DiscoveryService)
      .getControllers()
      .flatMap(({ instance, metatype }) => {
        const prototype = Object.getPrototypeOf(instance) as object;

        return scanner.getAllMethodNames(prototype).flatMap((name) => {
          const policy = reflector.getAllAndOverride<Policy | undefined>(POLICY_KEY, [
            (prototype as Record<string, object>)[name] as () => void,
            metatype as new () => unknown,
          ]);

          return policy?.kind === 'family' ? [policy.ability] : [];
        });
      });

    // The list, the start, and one function's own routes.
    expect(abilities.filter((ability) => ability === null)).toHaveLength(2);
    expect(abilities.filter((ability) => ability !== null)).toHaveLength(routes.length);
  });

  it('refuses every route with no proof, or a forged one', async () => {
    const occasionId = randomUUID();

    for (const route of routes) {
      const none = await send(route, occasionId);
      const forged = await send(route, occasionId, '1999999999.9779840000000.0.forged');

      expect([route.path, none.status, forged.status]).toEqual([route.path, 401, 401]);
    }
  });

  it('tells a number that is no member that the function isn’t there', async () => {
    const occasionId = await startOne(await door.prove());
    const stranger = await door.prove();

    for (const route of routes) {
      const response = await send(route, occasionId, stranger);

      expect([route.path, response.status]).toEqual([route.path, 404]);
      expect(problemSchema.parse(response.body).code).toBe('OCCASION_NOT_FOUND');
    }
  });

  it('keeps a host of one function out of every other', async () => {
    const theirs = await startOne(await door.prove());
    const host = await door.prove();

    await startOne(host);

    for (const route of routes) {
      const response = await send(route, theirs, host);

      expect([route.path, response.status]).toEqual([route.path, 404]);
    }
  });

  it('answers an address that isn’t an id as a function that isn’t there', async () => {
    const token = await door.prove();
    const response = await door.as(token).get('/not-an-id').expect(404);

    expect(problemSchema.parse(response.body).code).toBe('OCCASION_NOT_FOUND');
  });
});

/**
 * The same rules for an account's session (ADR 0014, decision 1124), which reaches a function
 * through the mobiles it proved: one whose mobiles are no member's is told nothing is there, and
 * one with no mobile at all, on every route.
 */
describe('authorization across every function route, for an account (ADR 0014)', () => {
  const sendAs = (route: RouteUnderTest, occasionId: string, account: Account) =>
    mobiles.as(account).send(route.method, path(route, occasionId).replace(/^\/v1/, ''));

  it('tells an account with no mobile that no function is there', async () => {
    const occasionId = await startOne(await door.prove());
    const account = await createAccount(app);

    for (const route of routes) {
      const response = await sendAs(route, occasionId, account);

      expect([route.path, response.status]).toEqual([route.path, 404]);
      expect(problemSchema.parse(response.body).code).toBe('OCCASION_NOT_FOUND');
    }
  });

  it('tells an account whose mobile is no member’s that the function isn’t there', async () => {
    const occasionId = await startOne(await door.prove());
    const host = door.newMobile();

    // Its own mobile hosts a function of its own, which reaches nothing of the other.
    await startOne(await door.prove(host));

    const account = await mobiles.signIn(host);

    for (const route of routes) {
      const response = await sendAs(route, occasionId, account);

      expect([route.path, response.status]).toEqual([route.path, 404]);
    }
  });
});
