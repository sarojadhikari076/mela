import type { INestApplicationContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { BOOKING_CHANGED_TOPIC } from '../src/modules/bookings/index.js';
import {
  ISSUE_REPORTED_TOPIC,
  ISSUE_REPORTER_UPDATE_TOPIC,
} from '../src/modules/issues/domain/issue-topics.js';
import { TEAM_NOTICE_TOPIC } from '../src/modules/organizations/index.js';
import { WorkerAppModule } from '../src/worker-app.module.js';

/**
 * Boots the worker as `main-worker` does. Handler tests build each handler by hand, so without this
 * a module missing a provider would only show when the real worker failed to start.
 */
describe('the worker app', () => {
  let worker: INestApplicationContext;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [WorkerAppModule] }).compile();

    worker = await moduleRef.init();
  });

  afterAll(async () => {
    await worker.close();
  });

  it.each([
    ISSUE_REPORTED_TOPIC,
    ISSUE_REPORTER_UPDATE_TOPIC,
    TEAM_NOTICE_TOPIC,
    // A palace family's function follows its booking (decision 934).
    BOOKING_CHANGED_TOPIC,
  ])('starts, with a handler for %s', (topic) => {
    const registry = worker.get(DomainEventRegistry, { strict: false });

    expect(registry.handlersFor(topic).length).toBeGreaterThan(0);
  });
});
