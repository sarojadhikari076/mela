import { readFileSync } from 'node:fs';

import { LIVE_TOPICS } from '@ticketpulse/contracts';
import { describe, expect, it } from 'vitest';

import {
  EVERY_LIVE_OPERATION,
  LIVE_TOPIC_OPERATIONS,
  liveQueryIds,
  operationOf,
} from './live-queries.js';

type Document = { paths: Record<string, Record<string, { operationId?: string }>> };

/** The generator camel-cases `AttentionController_list` into `attentionControllerList`. */
function generatedName(operationId: string): string {
  return operationId
    .split('_')
    .map((part, index) =>
      index === 0
        ? `${part.slice(0, 1).toLowerCase()}${part.slice(1)}`
        : `${part.slice(0, 1).toUpperCase()}${part.slice(1)}`,
    )
    .join('');
}

const document = JSON.parse(
  readFileSync(new URL('../openapi.json', import.meta.url), 'utf8'),
) as Document;
const operations = new Set(
  Object.values(document.paths).flatMap((methods) =>
    Object.values(methods).flatMap(({ operationId }) =>
      operationId ? [generatedName(operationId)] : [],
    ),
  ),
);

describe('the live topic to query map', () => {
  it('reads the operation names out of the document', () => {
    expect(operations.has('ordersControllerFind')).toBe(true);
    expect(operations.size).toBeGreaterThan(150);
  });

  it('covers every live topic', () => {
    expect(Object.keys(LIVE_TOPIC_OPERATIONS).sort()).toEqual([...LIVE_TOPICS].sort());
  });

  it.each(LIVE_TOPICS)('names only real operations for %s', (topic) => {
    for (const name of LIVE_TOPIC_OPERATIONS[topic]) {
      expect([name, operations.has(name)]).toEqual([name, true]);
    }
  });

  it('gathers the operations for a batch of topics, without repeats', () => {
    const ids = liveQueryIds(['orders', 'refunds']);

    expect(ids.has('ordersControllerFind')).toBe(true);
    expect(ids.has('refundRunsControllerView')).toBe(true);
    expect(ids.has('poolsControllerList')).toBe(false);
  });

  it('knows every operation a missed signal could have changed', () => {
    expect(EVERY_LIVE_OPERATION.has('checkinControllerStats')).toBe(true);
    expect(EVERY_LIVE_OPERATION.has('meControllerMe')).toBe(false);
  });

  it('reads the operation off a generated key, and nothing off any other', () => {
    expect(operationOf([{ _id: 'ordersControllerFind', baseUrl: '' }])).toBe(
      'ordersControllerFind',
    );
    expect(operationOf(['orders', 'list'])).toBeNull();
    expect(operationOf([])).toBeNull();
  });
});
