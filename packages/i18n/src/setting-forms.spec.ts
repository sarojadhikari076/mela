import { PLATFORM_SETTINGS } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { SETTING_FORMS } from './setting-forms.js';

describe('SETTING_FORMS', () => {
  it('round-trips every setting’s default through its fields unchanged', () => {
    for (const [key, form] of Object.entries(SETTING_FORMS)) {
      const { toText, fromText } = form();
      const fallback = PLATFORM_SETTINGS[key as keyof typeof PLATFORM_SETTINGS].default;
      const back = fromText(toText(fallback));

      // Features come back explicit, every switch on, which is what the empty default means.
      if (key === 'features') {
        expect(back, key).toHaveProperty('value.sms', true);
      } else {
        expect(back, key).toEqual({ value: fallback });
      }
    }
  });

  it('reads a fee in percent and pounds into basis points and pence, keeping only what was set', () => {
    const { fromText } = SETTING_FORMS['fees.schedules']();

    expect(
      fromText({ 'NPR.percentBp': '4.5', 'NPR.fixedMinor': '0', 'NPR.capMinor': '900.00' }),
    ).toEqual({ value: { NPR: { percentBp: 450, fixedMinor: 0, capMinor: 90_000 } } });
  });

  it('refuses a currency half filled in, naming the field', () => {
    const { fromText } = SETTING_FORMS['fees.sms']();

    expect(fromText({ 'GBP.home': '0.30', 'GBP.abroad': '' })).toEqual({
      field: 'GBP.abroad',
      error: 'Fill in all of this currency, or none',
    });
  });

  it('refuses a limit above its ceiling', () => {
    const { toText, fromText } = SETTING_FORMS['limits.new']();
    const text = toText(PLATFORM_SETTINGS['limits.new'].default);

    expect(fromText({ ...text, eventsLive: '100000' })).toMatchObject({ field: 'eventsLive' });
  });

  it('stores every feature switch explicitly', () => {
    const { fromText } = SETTING_FORMS.features();

    expect(fromText({ sms: 'off' })).toMatchObject({ value: { sms: false, boxOffice: true } });
  });
});
