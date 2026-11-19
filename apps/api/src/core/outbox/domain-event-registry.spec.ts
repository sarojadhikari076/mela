import { describe, expect, it, vi } from 'vitest';

import { scopedIdempotencyKey } from '../email/send-scope.js';

import { DomainEventRegistry } from './domain-event-registry.js';
import { DomainEventsProcessor } from './domain-events.processor.js';

const job = (topic: string, id = 'outbox-1') =>
  ({ id, data: { topic, payload: { id: 1 } } }) as never;

describe('domain events', () => {
  it('reaches every consumer of a topic', async () => {
    const registry = new DomainEventRegistry();
    const first = vi.fn(() => Promise.resolve());
    const second = vi.fn(() => Promise.resolve());

    registry.on('hold.expired', first);
    registry.on('hold.expired', second);
    await new DomainEventsProcessor(registry).process(job('hold.expired'));

    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();
  });

  it('runs the others even if one fails, and still fails the job for a retry', async () => {
    const registry = new DomainEventRegistry();
    const after = vi.fn(() => Promise.resolve());

    registry.on('topic', () => Promise.reject(new Error('broken')));
    registry.on('topic', after);

    await expect(new DomainEventsProcessor(registry).process(job('topic'))).rejects.toThrow();
    expect(after).toHaveBeenCalledOnce();
  });

  it('ignores a topic nobody reads', async () => {
    await expect(
      new DomainEventsProcessor(new DomainEventRegistry()).process(job('nothing')),
    ).resolves.toBeUndefined();
  });

  it('gives each handler of a job its own send scope, the same on a retry (decision 810)', async () => {
    const registry = new DomainEventRegistry();
    const keys: (string | undefined)[] = [];
    const sends = () => {
      keys.push(scopedIdempotencyKey('owner@example.com', 'team-notice'));

      return Promise.resolve();
    };

    registry.on('team.changed', sends);
    registry.on('team.changed', sends);

    const processor = new DomainEventsProcessor(registry);

    await processor.process(job('team.changed'));
    await processor.process(job('team.changed'));
    await processor.process(job('team.changed', 'outbox-2'));

    const [first, second, retryFirst, retrySecond, otherJob] = keys;

    expect(first).toBeDefined();
    expect(first).not.toBe(second);
    expect([retryFirst, retrySecond]).toEqual([first, second]);
    expect(otherJob).not.toBe(first);
  });
});
