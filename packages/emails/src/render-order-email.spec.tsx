import { describe, expect, it } from 'vitest';

import { renderOrderEmail } from './render-order-email.js';

const props = {
  firstName: 'Ada',
  eventName: 'Riverside Festival',
  organiserName: 'Riverside Events',
  imageUrl: 'https://cdn.example.com/cover.webp',
  when: 'Tue, 2 Jul 2030, 16:00 BST',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road, Bristol',
  directionsUrl: 'https://www.google.com/maps/search/?api=1&query=Riverside',
  calendarUrl: 'https://calendar.google.com/calendar/render?action=TEMPLATE',
  orderCode: 'TP-7K3M9Q',
  paidOn: '1 Jan 2030',
  lines: [{ name: 'Weekend Pass', quantity: 2, choices: ['Large'], total: '£40.00' }],
  bookingFee: '£1.30',
  vat: '£6.67',
  total: '£41.30',
  tickets: [
    { name: 'Weekend Pass', code: 'ABCD2345', imageId: 'ticket-one', holderName: null },
    { name: 'Weekend Pass', code: 'EFGH6789', imageId: 'ticket-two', holderName: 'Grace Hopper' },
  ],
  ticketsLeftOut: 0,
  url: 'http://localhost:3000/orders/TP-7K3M9Q#token',
  refundPolicy: 'Refunds up to 14 days before',
  minimumAge: 18,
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

  it('shows each ticket inline, with its code as text in case images are blocked', async () => {
    const { html, text } = await renderOrderEmail(props);

    expect(html).toContain('src="cid:ticket-one"');
    expect(html).toContain('src="cid:ticket-two"');
    expect(text).toContain('ABCD2345');
    expect(text).toContain('EFGH6789');
    expect(text).toContain('Ticket 2 of 2');
  });

  it('tells the buyer when, where, and what they agreed to', async () => {
    const { html, text } = await renderOrderEmail(props);

    expect(text).toContain('Riverside Park');
    expect(text).toContain('Refunds up to 14 days before');
    expect(text).toContain('18 and over');
    expect(text).toContain('Sold by Riverside Events');
    expect(html).toContain('Add to Google Calendar');
  });

  it('points to the rest when a big order has too many tickets to show', async () => {
    const { text } = await renderOrderEmail({ ...props, ticketsLeftOut: 3 });

    expect(text).toContain('3 more tickets are');
    expect(text).toContain('Ticket 2 of 5');
  });

  it('leaves out what doesn’t apply', async () => {
    const { html, text } = await renderOrderEmail({
      ...props,
      imageUrl: null,
      bookingFee: null,
      vat: null,
      minimumAge: null,
    });

    expect(html).not.toContain('cover.webp');
    expect(text).not.toContain('Booking fee');
    expect(text).not.toContain('VAT');
    expect(text).not.toContain('Age limit');
  });

  it('escapes what an organiser or buyer typed', async () => {
    const { html } = await renderOrderEmail({ ...props, eventName: '<script>alert(1)</script>' });

    expect(html).not.toContain('<script>alert');
  });

  it('welcomes a guest, with no receipt or refund policy', async () => {
    const { subject, text } = await renderOrderEmail({ ...props, isGuest: true });

    expect(subject).toBe('You’re on the guest list for Riverside Festival');
    expect(text).toContain('Riverside Events has put you on the guest list for Riverside Festival');
    expect(text).toContain('ABCD2345');
    expect(text).not.toContain('£41.30');
    expect(text).not.toContain('Refunds up to 14 days before');
    expect(text).toContain('Given by Riverside Events');
  });
});
