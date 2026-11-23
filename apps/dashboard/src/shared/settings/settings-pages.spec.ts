import { describe, expect, it } from 'vitest';

import { LEGACY_SETTINGS_TABS, SETTINGS_HREFS } from './settings-pages';

describe('the settings pages’ addresses', () => {
  it('sends every old tab to a page that exists', () => {
    for (const page of Object.values(LEGACY_SETTINGS_TABS)) {
      expect(page && SETTINGS_HREFS[page]).toMatch(/^\/settings/);
    }

    expect(LEGACY_SETTINGS_TABS.payouts).toBe('payments');
    expect(LEGACY_SETTINGS_TABS.vat).toBe('tax');
  });
});
