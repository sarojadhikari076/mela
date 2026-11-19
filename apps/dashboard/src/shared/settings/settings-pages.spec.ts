import { describe, expect, it } from 'vitest';

import { LEGACY_SETTINGS_TABS, SETTINGS_HREFS, settingsPagesFor } from './settings-pages';

describe('the settings pages each member sees', () => {
  it('gives an owner selling tickets in pounds every page', () => {
    expect(settingsPagesFor({ role: 'owner', offers: 'TICKETS', currency: 'GBP' })).toEqual([
      'general',
      'branding',
      'profile',
      'payments',
      'tax',
      'plan',
      'team',
      'activity',
    ]);
  });

  it('gives a venue no payments page, because families pay it directly', () => {
    expect(settingsPagesFor({ role: 'owner', offers: 'VENUE', currency: 'NPR' })).not.toContain(
      'payments',
    );
  });

  it('has no tax page where Mela charges no VAT', () => {
    expect(settingsPagesFor({ role: 'owner', offers: 'TICKETS', currency: 'USD' })).not.toContain(
      'tax',
    );
  });

  it('gives finance payments and tax, but no forms it cannot save', () => {
    expect(settingsPagesFor({ role: 'finance', offers: 'TICKETS', currency: 'GBP' })).toEqual([
      'general',
      'payments',
      'tax',
      'plan',
    ]);
  });

  it('gives door staff the read-only basics', () => {
    expect(settingsPagesFor({ role: 'door_staff', offers: 'BOTH', currency: 'NPR' })).toEqual([
      'general',
      'plan',
    ]);
  });

  it('sends every old tab to a page that exists', () => {
    for (const page of Object.values(LEGACY_SETTINGS_TABS)) {
      expect(page && SETTINGS_HREFS[page]).toMatch(/^\/settings/);
    }

    expect(LEGACY_SETTINGS_TABS.payouts).toBe('payments');
    expect(LEGACY_SETTINGS_TABS.vat).toBe('tax');
  });
});
