import { describe, expect, it } from 'vitest';

import { renderOrderEmail } from './render-order-email.js';

const props = {
  firstName: 'Ada',
  eventName: 'Riverside Festival',
  when: '2 Jul 2030, 16:00 BST',
  where: 'Riverside Park, Bristol',
  orderCode: 'TP-7K3M9Q',
  lines: ['2 × Weekend Pass'],
  total: '£41.30',
  url: 'http://localhost:3000/orders/TP-7K3M9Q#token',
};

describe('order email', () => {
  it('says what was bought, and links to the tickets', async () => {
    const { subject, html, text } = await renderOrderEmail(props);

    expect(subject).toBe('Your tickets for Riverside Festival');
    expect(html).toContain('href="http://localhost:3000/orders/TP-7K3M9Q#token"');
    expect(text).toContain('TP-7K3M9Q');
    expect(text).toContain('2 × Weekend Pass');
    expect(text).toContain('£41.30');
  });

  it('escapes what an organiser or buyer typed', async () => {
    const { html } = await renderOrderEmail({ ...props, eventName: '<script>alert(1)</script>' });

    expect(html).not.toContain('<script>alert');
  });
});
