import { describe, expect, it } from 'vitest';

import { salesContact, socialLinks } from './contact';

describe("Mela's links elsewhere", () => {
  it('shows nothing until an account is set', () => {
    expect(socialLinks({})).toEqual([]);
  });

  it('shows each network that is set, in a fixed order, whatever order they are set in', () => {
    expect(
      socialLinks({
        SOCIAL_TIKTOK: 'https://www.tiktok.com/@melatickets',
        SOCIAL_FACEBOOK: 'https://www.facebook.com/melatickets',
      }).map(({ name }) => name),
    ).toEqual(['Facebook', 'TikTok']);
  });

  it('refuses anything but an https address', () => {
    expect(
      socialLinks({
        SOCIAL_FACEBOOK: 'http://facebook.com/melatickets',
        SOCIAL_INSTAGRAM: 'javascript:alert(1)',
        SOCIAL_X: 'melatickets',
      }),
    ).toEqual([]);
  });
});

describe('talking to a person', () => {
  it('falls back to the support address and offers no WhatsApp until a number is set', () => {
    expect(salesContact({})).toEqual({ email: 'support@melatickets.com', whatsapp: null });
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
});
