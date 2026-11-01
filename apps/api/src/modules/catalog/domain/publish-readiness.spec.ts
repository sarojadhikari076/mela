import { describe, expect, it } from 'vitest';

import { checkReadiness, type ReadinessEvent, type ReadinessTicket } from './publish-readiness.js';

const NOW = new Date('2027-01-01T12:00:00.000Z');

const event: ReadinessEvent = {
  description: 'Three days by the river.',
  summary: 'Music by the river',
  coverImageUrl: 'https://images.example/cover.webp',
  refundPolicy: 'UP_TO_7_DAYS',
  endsAt: new Date('2027-07-04T21:00:00.000Z'),
};

const ticket: ReadinessTicket = {
  status: 'ACTIVE',
  saleMode: 'STANDALONE',
  visibility: 'PUBLIC',
  capacity: 100,
};

const statusOf = (checks: ReturnType<typeof checkReadiness>['checks'], name: string) =>
  checks.find(({ check }) => check === name);

describe('publish readiness', () => {
  it('is ready when every required check passes', () => {
    expect(checkReadiness(event, [ticket], NOW).isReady).toBe(true);
  });

  it.each([
    ['DESCRIPTION', { description: '' }],
    ['REFUND_POLICY', { refundPolicy: null }],
    ['NOT_ENDED', { endsAt: new Date('2026-12-31T12:00:00.000Z') }],
  ])('needs %s', (check, change) => {
    const { isReady, checks } = checkReadiness({ ...event, ...change }, [ticket], NOW);

    expect(isReady).toBe(false);
    expect(statusOf(checks, check)).toEqual({ check, isRequired: true, isDone: false });
  });

  it.each([
    ['no tickets', []],
    ['only a draft', [{ ...ticket, status: 'DRAFT' }]],
    ['only an archived ticket', [{ ...ticket, status: 'ARCHIVED' }]],
    ['only a paused ticket', [{ ...ticket, status: 'PAUSED' }]],
    ['only an add-on', [{ ...ticket, saleMode: 'ADD_ON' }]],
    ['only staff tickets', [{ ...ticket, visibility: 'STAFF_ONLY' }]],
    ['only a ticket with no stock', [{ ...ticket, capacity: 0 }]],
  ] as [string, ReadinessTicket[]][])('is not ready with %s', (_name, tickets) => {
    const { isReady, checks } = checkReadiness(event, tickets, NOW);

    expect(isReady).toBe(false);
    expect(statusOf(checks, 'SELLABLE_TICKET')?.isDone).toBe(false);
  });

  it('counts one good ticket among bad ones', () => {
    const tickets = [{ ...ticket, status: 'DRAFT' as const }, ticket];

    expect(checkReadiness(event, tickets, NOW).isReady).toBe(true);
  });

  it('only recommends a summary and a cover', () => {
    const { isReady, checks } = checkReadiness(
      { ...event, summary: '', coverImageUrl: null },
      [ticket],
      NOW,
    );

    expect(isReady).toBe(true);
    expect(statusOf(checks, 'SUMMARY')).toMatchObject({ isRequired: false, isDone: false });
    expect(statusOf(checks, 'COVER_IMAGE')).toMatchObject({ isRequired: false, isDone: false });
  });
});
