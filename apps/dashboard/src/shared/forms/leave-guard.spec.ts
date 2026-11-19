import { afterEach, describe, expect, it } from 'vitest';

import {
  askToLeave,
  holdLeave,
  hrefText,
  leaveRequestFor,
  settleLeave,
  stayHere,
} from './leave-guard';

describe('the leave guard', () => {
  const releases: (() => void)[] = [];

  function hold() {
    const held = holdLeave();

    releases.push(held.release);

    return held;
  }

  afterEach(() => {
    for (const release of releases.splice(0)) {
      release();
    }

    stayHere();
  });

  it('lets a link through while no form has changes', () => {
    expect(askToLeave('/settings/branding')).toBe(false);
    expect(settleLeave()).toBeNull();
  });

  it('stops a link while a form has changes, and remembers where it was going', () => {
    const { id } = hold();

    expect(askToLeave('/settings/branding')).toBe(true);
    expect(leaveRequestFor(id)).toBe('/settings/branding');
    expect(settleLeave()).toBe('/settings/branding');
    expect(leaveRequestFor(id)).toBeNull();
  });

  it('asks only the newest form, so one page never shows two questions', () => {
    const older = hold();
    const newer = hold();

    askToLeave('/orders');

    expect(leaveRequestFor(newer.id)).toBe('/orders');
    expect(leaveRequestFor(older.id)).toBeNull();
  });

  it('lets links through again once the form is saved or discarded', () => {
    const { release } = hold();

    release();

    expect(askToLeave('/orders')).toBe(false);
  });

  it('forgets the question when the person stays', () => {
    const { id } = hold();

    askToLeave('/orders');
    stayHere();

    expect(leaveRequestFor(id)).toBeNull();
    expect(askToLeave('/events')).toBe(true);
  });

  it('drops a question nobody is left to answer', () => {
    const { release } = hold();

    askToLeave('/orders');
    release();

    expect(settleLeave()).toBeNull();
  });
});

describe('a link address as text', () => {
  it('keeps a string as it is', () => {
    expect(hrefText('/settings/tax?x=1')).toBe('/settings/tax?x=1');
  });

  it('writes an object as its path and query', () => {
    expect(hrefText({ pathname: '/events/riverside/orders', query: { order: 'abc' } })).toBe(
      '/events/riverside/orders?order=abc',
    );
  });
});
