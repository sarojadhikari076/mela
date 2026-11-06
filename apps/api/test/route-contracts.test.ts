import type { INestApplication } from '@nestjs/common';
import { HTTP_CODE_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { DiscoveryService, MetadataScanner } from '@nestjs/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createOpenApiDocument } from '#core/http/openapi.js';

import { createHttpApp } from './support/create-http-app.js';

/**
 * Doc 18's Phase 1 guardrail for route response coverage, which nothing checked. **Every route
 * describes what a success looks like**, in one of the three ways this API actually answers:
 *
 * | How it answers | What declares it | Checked by the compiler? |
 * |---|---|---|
 * | A JSON body | `@ZodResponse({ type })` | Yes — the return type must match the schema |
 * | No body at all, 2xx | `@ApiNoContentResponse()`, `@ApiAcceptedResponse()` | No |
 * | A stream: CSV, PDF, SSE | `@ApiProduces` plus a 2xx schema | No |
 *
 * The audit counted 125 of 162 routes carrying `@ZodResponse` and called the other 37 gaps. That
 * conflated two different things: a `@Delete` answering 204 with `@ApiNoContentResponse()` is
 * complete, not missing anything, because it has no body to describe. The real hole was the
 * routes that set `@HttpCode(204)` and declared **nothing**.
 *
 * **Why declaring it everywhere, rather than only where the document was wrong.**
 * `@nestjs/swagger` infers a success response from `@HttpCode` — but only while no method-level
 * `@ApiResponse`-family decorator has written to that metadata first. Add `@ApiProblems` to
 * document a route's failures and the inferred success silently disappears. Measured on 6
 * November 2026: of 25 routes with an explicit `@HttpCode` and no success decorator, the 6 that
 * also carried a method-level `@ApiParam` or `@ApiProblems` shipped in `openapi.json` with no
 * success response at all, and the 19 that carried neither were fine. So the document got worse
 * the more carefully the errors were documented, which is the wrong way round. An explicit
 * declaration does not depend on that inference, so all 25 now have one (decision 322).
 *
 * `@ZodResponse` stays the preferred form wherever there is a body, because it is the only one of
 * the three that fails compilation when a handler's return type drifts from the schema it claims.
 */

/** nestjs-zod 5.5.0 sets this through `ZodSerializerDto`, which `ZodResponse` applies. */
const ZOD_SERIALIZER_DTO = 'ZOD_SERIALIZER_DTO_OPTIONS';
const API_RESPONSE = 'swagger/apiResponse';
const API_PRODUCES = 'swagger/apiProduces';

/**
 * Routes with no declared success response, and why. **This list should stay empty**: a route that
 * answers without a body says so with `@ApiNoContentResponse()`, which costs one line.
 */
const WITHOUT_SUCCESS_RESPONSE: Record<string, string> = {
  'StripeWebhooksController.receive':
    'The controller is `@ApiExcludeController`: Stripe calls this, and it is not part of the ' +
    'published API, so there is no client to describe it to.',
  'StripeWebhooksController.receiveAccounts':
    'The accounts endpoint, excluded for the same reason.',
};

type Route = {
  key: string;
  /** A JSON body whose shape the compiler checks against the schema. */
  contracted: boolean;
  /** Any 2xx entry in the swagger metadata, however it got there. */
  declared: boolean;
  /** A stream, so the body is a content type rather than a schema. */
  streamed: boolean;
  statusCode: number | undefined;
};

function isSuccess(status: string): boolean {
  return status === 'default' || /^2\d\d$/.test(status);
}

describe('route response contracts', () => {
  let app: INestApplication;
  let routes: Route[];

  beforeAll(async () => {
    app = await createHttpApp();

    const scanner = app.get(MetadataScanner);

    routes = app
      .get(DiscoveryService)
      .getControllers()
      .flatMap(({ instance, metatype }) => {
        const prototype = Object.getPrototypeOf(instance) as object;

        return scanner
          .getAllMethodNames(prototype)
          .map((name) => ({
            name,
            handler: (prototype as Record<string, object>)[name] as object,
          }))
          .filter(({ handler }) => Reflect.hasMetadata(PATH_METADATA, handler))
          .map(({ name, handler }) => {
            const responses = (Reflect.getMetadata(API_RESPONSE, handler) ?? {}) as Record<
              string,
              unknown
            >;

            return {
              key: `${(metatype as { name: string }).name}.${name}`,
              contracted: Reflect.getMetadata(ZOD_SERIALIZER_DTO, handler) !== undefined,
              declared: Object.keys(responses).some(isSuccess),
              streamed: Reflect.getMetadata(API_PRODUCES, handler) !== undefined,
              statusCode: Reflect.getMetadata(HTTP_CODE_METADATA, handler) as number | undefined,
            };
          });
      });
  });

  afterAll(async () => {
    await app.close();
  });

  it('finds the routes it should be judging', () => {
    expect(routes.length).toBeGreaterThan(120);
    expect(routes.map(({ key }) => key)).toContain('OrdersController.list');
  });

  it('reads the decorators it looks for, rather than assuming their keys', () => {
    // If nestjs-zod or @nestjs/swagger renames a metadata key, every route would read as
    // undeclared and the allow-list would look enormous. These fail first, and say why.
    expect(routes.filter(({ contracted }) => contracted).length).toBeGreaterThan(100);
    expect(routes.filter(({ streamed }) => streamed).length).toBeGreaterThan(3);
  });

  it('describes a success on every route', () => {
    const silent = routes
      .filter(({ contracted, declared, streamed }) => !contracted && !declared && !streamed)
      .map(({ key }) => key)
      .filter((key) => !(key in WITHOUT_SUCCESS_RESPONSE));

    expect(silent.sort()).toEqual([]);
  });

  it('gives a JSON body a compiler-checked contract, not a hand-written schema', () => {
    // A 2xx declared with a `type` but no `@ZodResponse` is a shape the compiler never checks,
    // which is how a handler's return type drifts away from what the document promises.
    const handWritten = routes
      .filter(({ contracted, streamed, statusCode }) => {
        if (contracted || streamed) {
          return false;
        }

        return statusCode !== undefined && statusCode !== 204 && statusCode !== 202;
      })
      .map(({ key }) => key);

    expect(handWritten.sort()).toEqual([]);
  });

  it('keeps no exemption the route has stopped needing', () => {
    const known = new Map(routes.map((route) => [route.key, route]));
    const stale = Object.keys(WITHOUT_SUCCESS_RESPONSE).filter((key) => {
      const route = known.get(key);

      return !route || route.contracted || route.declared || route.streamed;
    });

    expect(stale.sort()).toEqual([]);
  });

  it('gives every exemption a reason worth reading', () => {
    const thin = Object.entries(WITHOUT_SUCCESS_RESPONSE)
      .filter(([, reason]) => reason.length < 25)
      .map(([key]) => key);

    expect(thin).toEqual([]);
  });

  /**
   * The two above read the decorators. These read the document those decorators produce, which is
   * the artefact every generated client is built from — and the place the inference above went
   * wrong without anyone noticing.
   */
  describe('the document it produces', () => {
    let operations: { route: string; statuses: string[] }[];

    beforeAll(() => {
      const paths = createOpenApiDocument(app).paths;

      operations = Object.entries(paths).flatMap(([path, methods]) =>
        Object.entries(methods as Record<string, unknown>)
          .filter(([, operation]) => operation !== null && typeof operation === 'object')
          .map(([method, operation]) => ({
            route: `${method.toUpperCase()} ${path}`,
            statuses: Object.keys(
              (operation as { responses?: Record<string, unknown> }).responses ?? {},
            ),
          })),
      );
    });

    it('finds the operations it should be judging', () => {
      expect(operations.length).toBeGreaterThan(150);
    });

    it('tells every caller what a success looks like', () => {
      const silent = operations
        .filter(({ statuses }) => !statuses.some(isSuccess))
        .map(({ route }) => route);

      expect(silent.sort()).toEqual([]);
    });

    it('promises one success status per operation, not several', () => {
      // Two 2xx entries means a client cannot tell which it will get, and in practice it means
      // an inferred status was left beside a declared one.
      const ambiguous = operations
        .filter(({ statuses }) => statuses.filter(isSuccess).length > 1)
        .map(({ route, statuses }) => `${route} → ${statuses.filter(isSuccess).join(', ')}`);

      expect(ambiguous.sort()).toEqual([]);
    });
  });
});
