import type { INestApplication } from '@nestjs/common';
import { problemSchema, readinessSchema } from '@ticketpulse/contracts';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createOpenApiDocument } from '../src/core/http/openapi.js';

import { createHttpApp } from './support/create-http-app.js';

describe('health and HTTP conventions', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createHttpApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers the liveness probe without a session', async () => {
    const response = await request(app.getHttpServer()).get('/health/live').expect(200);

    expect(response.body).toEqual({ status: 'ok' });
  });

  it('reports the real database and Redis as ready', async () => {
    const response = await request(app.getHttpServer()).get('/health/ready').expect(200);
    const readiness = readinessSchema.parse(response.body);

    expect(readiness.status).toBe('ready');
    expect(readiness.checks).toEqual({ database: 'up', redis: 'up' });
  });

  it('returns the caller’s request id', async () => {
    const response = await request(app.getHttpServer())
      .get('/health/live')
      .set('X-Request-Id', 'trace-123');

    expect(response.headers['x-request-id']).toBe('trace-123');
  });

  it('replaces a request id that is not safe to log', async () => {
    const response = await request(app.getHttpServer())
      .get('/health/live')
      .set('X-Request-Id', 'bad id {with} junk');

    expect(response.headers['x-request-id']).toMatch(/^[\da-f-]{36}$/);
  });

  it('sends security headers', async () => {
    const response = await request(app.getHttpServer()).get('/health/live');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('builds the OpenAPI document that the API client is generated from', () => {
    const document = createOpenApiDocument(app);

    expect(Object.keys(document.paths)).toEqual(
      expect.arrayContaining(['/health/live', '/health/ready', '/v1/me']),
    );
  });

  it('answers unknown routes with an RFC 9457 problem carrying the request id', async () => {
    const response = await request(app.getHttpServer())
      .get('/v1/does-not-exist')
      .set('X-Request-Id', 'trace-404')
      .expect(404);

    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(problemSchema.parse(response.body)).toMatchObject({
      code: 'NOT_FOUND',
      status: 404,
      requestId: 'trace-404',
    });
  });
});
