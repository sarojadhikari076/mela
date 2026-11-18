import { describe, expect, it } from 'vitest';

import { salesContact, whatsappWith } from './contact';

describe('talking to a person', () => {
  it('falls back to the support address and offers no WhatsApp until a number is set', () => {
    expect(salesContact({})).toEqual({
      email: 'support@melatickets.com',
      whatsapp: null,
      phone: null,
    });
  });

  it('turns a number written any usual way into a wa.me link', () => {
    expect(salesContact({ SALES_WHATSAPP: '+977 981-234 5678' }).whatsapp).toBe(
      'https://wa.me/9779812345678',
    );
  });

  it('ignores a number too short or too long to be one', () => {
    expect(salesContact({ SALES_WHATSAPP: '12345' }).whatsapp).toBeNull();
    expect(salesContact({ SALES_WHATSAPP: '1234567890123456' }).whatsapp).toBeNull();
  });

  it('uses the sales address when there is one', () => {
    expect(salesContact({ SALES_EMAIL: 'hello@melatickets.com' }).email).toBe(
      'hello@melatickets.com',
    );
  });

  it('turns a phone number into a tel: link with its country code', () => {
    expect(salesContact({ SALES_PHONE: '+977 1 5550123' }).phone).toBe('tel:+97715550123');
  });

  it('opens a WhatsApp chat with its first line typed', () => {
    expect(whatsappWith('https://wa.me/9779812345678', 'नमस्ते, Mela?')).toBe(
      'https://wa.me/9779812345678?text=%E0%A4%A8%E0%A4%AE%E0%A4%B8%E0%A5%8D%E0%A4%A4%E0%A5%87%2C%20Mela%3F',
    );
  });
});
