import { describe, expect, it, vi } from 'vitest';

import { DomainEventRegistry } from './domain-event-registry.js';
import { DomainEventsProcessor } from './domain-events.processor.js';

const job = (topic: string) => ({ data: { topic, payload: { id: 1 } } }) as never;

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
});
