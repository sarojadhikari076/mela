import { describe, expect, it } from 'vitest';

import { messageCharge, messagePriceFor } from './messages.js';

describe('messagePriceFor', () => {
  it('prices an SMS in rupees, per segment, in paisa', () => {
    expect(messagePriceFor('NPR', 'SMS')).toBe(200);
  });

  it('has no price where paid channels are not offered', () => {
    expect(messagePriceFor('GBP', 'SMS')).toBeNull();
    expect(messagePriceFor('AUD', 'SMS')).toBeNull();
  });
});

describe('messageCharge', () => {
  it('charges each segment the gateway accepted', () => {
    expect(messageCharge('NPR', 'SMS', 2)).toBe(400);
  });

  it('charges nothing for a message that was never accepted', () => {
    expect(messageCharge('NPR', 'SMS', 0)).toBe(0);
  });

  it('refuses a currency with no price rather than charging nothing', () => {
    expect(() => messageCharge('GBP', 'SMS', 1)).toThrow(/GBP/);
  });
});
