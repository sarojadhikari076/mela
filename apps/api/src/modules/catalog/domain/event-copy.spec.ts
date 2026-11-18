import { describe, expect, it } from 'vitest';

import {
  planCopy,
  shiftDate,
  type CopyGroup,
  type CopyPool,
  type CopyTicket,
} from './event-copy.js';

const ticket = (id: string, change: Partial<CopyTicket> = {}): CopyTicket => ({
  id,
  status: 'ACTIVE',
  poolIds: [],
  parentIds: [],
  releaseAfterId: null,
  optionGroupIds: [],
  imageId: null,
  ...change,
});

const pool = (id: string, isDedicated = false): CopyPool => ({ id, isDedicated });

const group = (id: string, poolIds: (string | null)[] = []): CopyGroup => ({
  id,
  choices: poolIds.map((poolId) => ({ poolId })),
});

describe('shifting dates', () => {
  it('moves a date by the gap between the two starts', () => {
    const moved = shiftDate(new Date('2027-03-01T10:00:00.000Z'), 86_400_000);

    expect(moved?.toISOString()).toBe('2027-03-02T10:00:00.000Z');
  });

  it('leaves an open-ended date open', () => {
    expect(shiftDate(null, 86_400_000)).toBeNull();
  });
});

describe('planning a copy', () => {
  it('copies everything live', () => {
    const plan = planCopy(
      [ticket('a', { poolIds: ['shared', 'own-a'] })],
      [pool('shared'), pool('own-a', true)],
      [group('g', ['choice', null])],
    );

    expect(plan.tickets.map(({ id }) => id)).toEqual(['a']);
    expect(plan.poolIds).toEqual(new Set(['shared', 'own-a']));
    expect(plan.groupIds).toEqual(['g']);
  });

  it('leaves archived tickets behind', () => {
    const plan = planCopy([ticket('old', { status: 'ARCHIVED' }), ticket('new')], [], []);

    expect(plan.tickets.map(({ id }) => id)).toEqual(['new']);
  });

  it('keeps paused and draft tickets, because they were the organiser’s choice', () => {
    const plan = planCopy(
      [ticket('p', { status: 'PAUSED' }), ticket('d', { status: 'DRAFT' })],
      [],
      [],
    );

    expect(plan.tickets).toHaveLength(2);
  });

  it('keeps shared pools nothing uses, because they were set up deliberately', () => {
    expect(planCopy([], [pool('spare')], []).poolIds).toEqual(new Set(['spare']));
  });

  it('drops the private stock of an archived ticket', () => {
    const plan = planCopy(
      [ticket('old', { status: 'ARCHIVED', poolIds: ['own'] })],
      [pool('own', true)],
      [],
    );

    expect(plan.poolIds).toEqual(new Set());
  });

  it('keeps a choice’s private stock', () => {
    const plan = planCopy([], [pool('stock', true)], [group('g', ['stock'])]);

    expect(plan.poolIds).toEqual(new Set(['stock']));
  });

  it('breaks a release that waited on an archived ticket, not the ticket', () => {
    const plan = planCopy(
      [ticket('old', { status: 'ARCHIVED' }), ticket('next', { releaseAfterId: 'old' })],
      [],
      [],
    );

    expect(plan.tickets[0]?.releaseAfterId).toBeNull();
  });

  it('keeps a release between two live tickets', () => {
    const plan = planCopy([ticket('a'), ticket('b', { releaseAfterId: 'a' })], [], []);

    expect(plan.tickets[1]?.releaseAfterId).toBe('a');
  });

  it('drops add-on links to archived parents, and option links nothing else', () => {
    const plan = planCopy(
      [
        ticket('old', { status: 'ARCHIVED' }),
        ticket('live'),
        ticket('addon', { parentIds: ['old', 'live'], optionGroupIds: ['g'] }),
      ],
      [],
      [group('g')],
    );

    expect(plan.tickets[1]?.parentIds).toEqual(['live']);
    expect(plan.tickets[1]?.optionGroupIds).toEqual(['g']);
  });

  it('only copies images a copied ticket uses', () => {
    const plan = planCopy(
      [ticket('old', { status: 'ARCHIVED', imageId: 'x' }), ticket('live', { imageId: 'y' })],
      [],
      [],
    );

    expect(plan.imageIds).toEqual(['y']);
  });
});

// Decision 802: a copy may not sell more widely than its original.
describe('a ticket that loses its link in the copy', () => {
  it('is copied as a draft when every one of its parents was archived', () => {
    const plan = planCopy(
      [ticket('parent', { status: 'ARCHIVED' }), ticket('add-on', { parentIds: ['parent'] })],
      [],
      [],
    );

    expect(plan.tickets).toEqual([
      expect.objectContaining({ id: 'add-on', parentIds: [], status: 'DRAFT' }),
    ]);
  });

  it('is copied as a draft when the ticket it was released after was archived', () => {
    const plan = planCopy(
      [ticket('early', { status: 'ARCHIVED' }), ticket('later', { releaseAfterId: 'early' })],
      [],
      [],
    );

    expect(plan.tickets).toEqual([
      expect.objectContaining({ id: 'later', releaseAfterId: null, status: 'DRAFT' }),
    ]);
  });

  it('keeps its status while one of its parents is still live', () => {
    const plan = planCopy(
      [
        ticket('gone', { status: 'ARCHIVED' }),
        ticket('day'),
        ticket('add-on', { parentIds: ['gone', 'day'] }),
      ],
      [],
      [],
    );

    expect(plan.tickets.find(({ id }) => id === 'add-on')).toMatchObject({
      parentIds: ['day'],
      status: 'ACTIVE',
    });
  });
});
