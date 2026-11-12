import { ORGANIZATION_LIMITS, PLATFORM_SETTINGS } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { resolveLimit } from './limits.js';

const settings = {
  new: PLATFORM_SETTINGS['limits.new'].default,
  standard: PLATFORM_SETTINGS['limits.standard'].default,
};

describe('resolveLimit', () => {
  it('gives a new organisation the lower defaults, and everyone else the standard ones', () => {
    expect(resolveLimit('eventsLive', { trustLevel: 'NEW', limitOverrides: {} }, settings)).toBe(3);
    expect(
      resolveLimit('eventsLive', { trustLevel: 'STANDARD', limitOverrides: {} }, settings),
    ).toBe(100);
    expect(
      resolveLimit('eventsLive', { trustLevel: 'TRUSTED', limitOverrides: {} }, settings),
    ).toBe(100);
  });

  it('lets an organisation’s override win over its trust level, either way', () => {
    const policy = { trustLevel: 'NEW' as const, limitOverrides: { eventsLive: 12 } };

    expect(resolveLimit('eventsLive', policy, settings)).toBe(12);
    expect(
      resolveLimit(
        'teamMembers',
        { trustLevel: 'STANDARD', limitOverrides: { teamMembers: 2 } },
        settings,
      ),
    ).toBe(2);
  });

  it('never goes above the ceiling in code, whatever is stored', () => {
    const ceiling = ORGANIZATION_LIMITS.eventsLive.ceiling;
    const raised = { ...settings, standard: { ...settings.standard, eventsLive: ceiling + 1 } };

    expect(resolveLimit('eventsLive', { trustLevel: 'STANDARD', limitOverrides: {} }, raised)).toBe(
      ceiling,
    );
  });
});
