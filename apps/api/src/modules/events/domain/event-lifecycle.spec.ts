import type { EventAction, EventView } from '@ticketpulse/contracts';
import { describe, expect, it } from 'vitest';

import { availableActions, nextStatus } from './event-lifecycle.js';

const allowed = (status: EventView['status'], facts = { hasEnded: false, hasSales: false }) =>
  availableActions(status, facts);

describe('event lifecycle', () => {
  it.each<[EventView['status'], EventAction, EventView['status']]>([
    ['DRAFT', 'PUBLISH', 'PUBLISHED'],
    ['PUBLISHED', 'UNPUBLISH', 'DRAFT'],
    ['PUBLISHED', 'CANCEL', 'CANCELLED'],
    ['DRAFT', 'ARCHIVE', 'ARCHIVED'],
    ['CANCELLED', 'ARCHIVE', 'ARCHIVED'],
  ])('%s + %s gives %s', (status, action, expected) => {
    expect(nextStatus(action)).toBe(expected);
    expect(allowed(status)).toContain(action);
  });

  it('offers a draft publishing and archiving only', () => {
    expect(allowed('DRAFT')).toEqual(['PUBLISH', 'ARCHIVE']);
  });

  it('never lets an archived event move again', () => {
    expect(allowed('ARCHIVED')).toEqual([]);
    expect(allowed('ARCHIVED', { hasEnded: true, hasSales: true })).toEqual([]);
  });

  it('never brings a cancelled event back', () => {
    expect(allowed('CANCELLED')).toEqual(['ARCHIVE']);
  });

  it('keeps a live event out of the archive until it is over', () => {
    expect(allowed('PUBLISHED')).not.toContain('ARCHIVE');
    expect(allowed('PUBLISHED', { hasEnded: true, hasSales: false })).toContain('ARCHIVE');
  });

  it('refuses to unpublish once anyone has bought or is buying', () => {
    expect(allowed('PUBLISHED', { hasEnded: false, hasSales: true })).toEqual(['CANCEL']);
  });

  it('has nothing left to cancel once a published event is over', () => {
    expect(allowed('PUBLISHED', { hasEnded: true, hasSales: true })).toEqual(['ARCHIVE']);
  });

  it('cannot publish an event that has ended', () => {
    expect(allowed('DRAFT', { hasEnded: true, hasSales: false })).toEqual(['ARCHIVE']);
  });
});
