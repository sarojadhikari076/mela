import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { problemSchema } from '@ticketpulse/contracts';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { POLICY_KEY } from '../src/core/authorization/policy.js';
import { createOpenApiDocument } from '../src/core/http/openapi.js';

import {
  createAccount,
  createOrganization,
  DASHBOARD_ORIGIN,
  type Account,
} from './support/accounts.js';
import { createHttpApp } from './support/create-http-app.js';

type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete';

const HTTP_METHODS: HttpMethod[] = ['get', 'post', 'put', 'patch', 'delete'];

/** Built from the live route list, so a new tenant route is covered without touching this file. */
type RouteUnderTest = { method: HttpMethod; path: string };

describe('authorization across every route', () => {
  let app: INestApplication<App>;
  let tenantRoutes: { method: HttpMethod; path: string }[];
  let outsider: Account;
  let organizationId: string;

  beforeAll(async () => {
    app = await createHttpApp();

    const owner = await createAccount(app);

    outsider = await createAccount(app);
    organizationId = (await createOrganization(app, owner)).id;
    tenantRoutes = Object.entries(createOpenApiDocument(app).paths)
      .filter(([path]) => path.includes('{orgId}'))
      .flatMap(([path, operations]) =>
        HTTP_METHODS.filter((method) => method in operations).map((method) => ({ method, path })),
      );
  });

  afterAll(async () => {
    await app.close();
  });

  const send = ({ method, path }: RouteUnderTest) =>
    request(app.getHttpServer())
      [method](path.replace('{orgId}', organizationId).replace(/\{\w+\}/g, randomUUID()))
      .set('Origin', DASHBOARD_ORIGIN);

  it('finds the tenant routes it should be testing', () => {
    expect(tenantRoutes).toContainEqual({ method: 'get', path: '/v1/organizations/{orgId}' });
    expect(tenantRoutes).toContainEqual({
      method: 'get',
      path: '/v1/organizations/{orgId}/members',
    });
    expect(tenantRoutes).toContainEqual({
      method: 'patch',
      path: '/v1/organizations/{orgId}/events/{eventId}',
    });
    expect(tenantRoutes).toContainEqual({
      method: 'post',
      path: '/v1/organizations/{orgId}/events/{eventId}/ticket-types',
    });
  });

  it('gives every controller method a policy', () => {
    const reflector = app.get(Reflector);
    const scanner = app.get(MetadataScanner);
    const missing = app
      .get(DiscoveryService)
      .getControllers()
      .flatMap(({ instance, metatype }) => {
        const controller = metatype as object;
        const prototype = Object.getPrototypeOf(instance) as object;

        return scanner
          .getAllMethodNames(prototype)
          .filter(
            (name) =>
              !reflector.getAllAndOverride(POLICY_KEY, [
                (prototype as Record<string, object>)[name] as () => void,
                controller as new () => unknown,
              ]),
          )
          .map((name) => `${(controller as { name: string }).name}.${name}`);
      });

    expect(missing).toEqual([]);
  });

  it('refuses every tenant route without a session', async () => {
    for (const route of tenantRoutes) {
      const response = await send(route);

      expect([route.path, response.status]).toEqual([route.path, 401]);
    }
  });

  it('hides every tenant route from a user outside the organization', async () => {
    for (const route of tenantRoutes) {
      const response = await send(route).set('Cookie', outsider.cookie);

      expect([route.path, response.status]).toEqual([route.path, 404]);
      expect(problemSchema.parse(response.body).code).toBe('ORGANIZATION_NOT_FOUND');
    }
  });
});
