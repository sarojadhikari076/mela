import { describe, expect, it } from 'vitest';

import { renderAttendeeEmail } from './render-attendee-email.js';

const props = {
  buyerName: 'Ada Byron',
  eventName: 'Riverside Festival',
  organiserName: 'Riverside Events',
  imageUrl: null,
  when: 'Tue, 2 Jul 2030, 16:00 BST',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road, Bristol',
  directionsUrl: 'https://www.google.com/maps/search/?api=1&query=Riverside',
  calendarUrl: 'https://calendar.google.com/calendar/render?action=TEMPLATE',
  tickets: [
    { name: 'Weekend Pass', code: 'ABCD2345', imageId: 'ticket-one', holderName: 'Grace Hopper' },
  ],
  ticketsLeftOut: 0,
  refundPolicy: 'Refunds up to 14 days before.',
  minimumAge: null,
};

describe('attendee email', () => {
  it('says who sent it, and shows the ticket with its door code', async () => {
    const { subject, html, text } = await renderAttendeeEmail(props);

    expect(subject).toBe('Ada Byron sent you a ticket for Riverside Festival');
    expect(html).toContain('src="cid:ticket-one"');
    expect(text).toContain('ABCD2345');
    expect(text).toContain('Grace Hopper');
  });

  it('has no link to the order, which would open other people’s tickets', async () => {
    const { html } = await renderAttendeeEmail(props);

    expect(html).not.toContain('/orders/');
    expect(html).not.toContain('£');
  });
});
