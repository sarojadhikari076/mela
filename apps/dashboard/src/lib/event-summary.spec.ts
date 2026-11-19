import { describe, expect, it } from 'vitest';

import { salesStateChoices } from './event-summary';

const tickets = (...states: string[]) =>
  states.map((salesState) => ({ salesState }) as Parameters<typeof salesStateChoices>[0][number]);

describe("the board filter's choices", () => {
  it('lists every state in reading order, selling first and archived last, with its count', () => {
    expect(salesStateChoices(tickets('DRAFT', 'ON_SALE', 'SOLD_OUT', 'ON_SALE'))).toEqual([
      { state: 'ON_SALE', count: 2 },
      { state: 'SOLD_OUT', count: 1 },
      { state: 'PAUSED', count: 0 },
      { state: 'SCHEDULED', count: 0 },
      { state: 'WAITING_FOR_RELEASE', count: 0 },
      { state: 'READY', count: 0 },
      { state: 'ENDED', count: 0 },
      { state: 'DRAFT', count: 1 },
      { state: 'ARCHIVED', count: 0 },
    ]);
  });
});
