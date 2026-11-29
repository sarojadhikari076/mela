import { BRAND_COLORS, CHALLENGE_AGE, INVITATION_VALID_DAYS } from '@mela/contracts';
import { describe, expect, it } from 'vitest';

import { renderTwoFactorChangedEmail, renderWelcomeEmail } from './account-emails.js';
import {
  renderAttendeeEmail,
  renderBuyerDataEmail,
  renderErasureCodeEmail,
  renderEventReminderEmail,
  renderOrderEmail,
  renderTicketLookupEmail,
} from './buyer-emails.js';
import {
  renderLatePaymentRefundEmail,
  renderRefundNoticeEmail,
  renderTicketHolderRefundEmail,
} from './buyer-notices.js';
import { COLORS, TONES } from './components/theme.js';
import { EMAIL_FIXTURES, NEPALI_FIXTURES, ORDER_FIXTURE, PREVIEW_SITE } from './fixtures.js';
import { renderFunctionInvitationEmail } from './invitation-emails.js';
import {
  renderInvitationEmail,
  renderPayoutsChangedEmail,
  renderRefundsOwedEmail,
  renderPublishFailedEmail,
  renderRemovedFromTeamEmail,
  renderRoleChangedEmail,
} from './team-emails.js';

const site = PREVIEW_SITE;
const INJECTION = '<script>alert(1)</script>';

describe.each(Object.entries(EMAIL_FIXTURES))('%s', (_, render) => {
  it('has a subject, the frame, a preview line and plain text', async () => {
    const { subject, html, text } = await render();

    expect(subject.length).toBeGreaterThan(0);
    expect(html).toContain('lang="en-GB"');
    expect(html).toContain('name="viewport"');
    expect(html).toContain(`src="${site.webUrl}/icon-192.png"`);
    expect(html).toContain('data-skip-in-text="true"');
    expect(text).toContain('It carries no marketing');
    expect(text).not.toContain('<');
  });

  it("names Mela's own accounts in the footer, as words a blocked image can't hide", async () => {
    const { html, text } = await render();

    expect(text).toContain('Find Mela on');
    expect(html).toContain('href="https://www.instagram.com/melatickets"');
  });

  it('has one h1, and says its language on the body too', async () => {
    const { html } = await render();

    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toMatch(/<body[^>]* lang="en-GB"/);
  });

  // Gmail on a phone inverts every colour in dark mode and reads none of our dark rules, so a
  // dark band would come out light over a dark body. Only light surfaces and the brand's own
  // colour, which white words sit on, are painted inline (decision 1086).
  it('paints only light surfaces and the brand colour, so an inverted inbox shows one page', async () => {
    const { html } = await render();
    const painted = [...html.matchAll(/style="[^"]*background-color:\s*(#[0-9a-f]{6})/gi)].map(
      ([, hex = '']) => hex.toLowerCase(),
    );

    for (const hex of painted) {
      expect(PAINTABLE).toContain(hex);
    }
  });
});

const PAINTABLE = [
  COLORS.page,
  COLORS.panel,
  ...Object.values(TONES).map(({ light }) => light),
  ...Object.values(BRAND_COLORS).map(({ hex }) => hex.toLowerCase()),
];

/** The API's `MAX_TICKETS_IN_EMAIL`: more than this go only in the PDF. */
const MOST_TICKETS_IN_AN_EMAIL = 20;
/** Gmail hides everything past 102KB behind "View entire message", footer and all. */
const GMAIL_CLIPS_AT = 102 * 1024;

describe('an order with as many tickets as an email carries', () => {
  it('stays well under the size Gmail clips at', async () => {
    const [ticket] = ORDER_FIXTURE.tickets;

    if (ticket === undefined) {
      throw new Error('The order fixture needs a ticket to copy');
    }

    const tickets = Array.from({ length: MOST_TICKETS_IN_AN_EMAIL }, (_, index) => ({
      ...ticket,
      code: `CODE${String(index).padStart(4, '0')}`,
      imageId: `ticket-${String(index)}`,
    }));
    const { html } = await renderOrderEmail({ ...ORDER_FIXTURE, tickets });

    expect(new TextEncoder().encode(html).length).toBeLessThan(GMAIL_CLIPS_AT * 0.8);
  });
});

describe('the footer before Mela has accounts', () => {
  it('names none, rather than a line with nothing after it', async () => {
    const { text } = await renderOrderEmail({ ...ORDER_FIXTURE, site: { ...site, social: [] } });

    expect(text).not.toContain('Find Mela on');
    expect(text).not.toContain('instagram.com');
  });
});

describe('order email', () => {
  it('says what was bought, and links to the tickets', async () => {
    const { subject, html, text } = await renderOrderEmail(ORDER_FIXTURE);

    expect(subject).toBe('Your tickets for Riverside Festival 2027');
    expect(html).toContain(`href="${ORDER_FIXTURE.url}"`);
    expect(text).toContain('ML-7K3M9Q');
    expect(text).toContain('2 × Weekend Pass');
    expect(text).toContain('£269.30');
  });

  it('shows each ticket inline, with its code as text in case images are blocked', async () => {
    const { html, text } = await renderOrderEmail(ORDER_FIXTURE);

    expect(html).toContain('src="cid:ticket-one"');
    expect(html).toContain('src="cid:ticket-two"');
    expect(text).toContain('ABCD2345');
    expect(text).toContain('EFGH6789');
    expect(text).toContain('Ticket 2 of 2');
    expect(text).toContain('For Grace Hopper');
  });

  it('tells the buyer when, where, and what they agreed to', async () => {
    const { html, text } = await renderOrderEmail(ORDER_FIXTURE);

    expect(text).toContain('Riverside Park');
    expect(text).toContain('Refunds up to 14 days before the event.');
    expect(text).toContain('18 and over');
    expect(text).toContain('Sold by Riverside Events');
    expect(html).toContain('Add to Google Calendar');
  });

  it('points to the rest when a big order has too many tickets to show', async () => {
    const { text } = await renderOrderEmail({ ...ORDER_FIXTURE, ticketsLeftOut: 3 });

    expect(text).toContain('3 more tickets are');
    expect(text).toContain('Ticket 2 of 5');
  });

  it('leaves out what doesn’t apply', async () => {
    const { html, text } = await renderOrderEmail({
      ...ORDER_FIXTURE,
      imageUrl: null,
      bookingFee: null,
      vat: null,
      minimumAge: null,
    });

    expect(html).not.toContain('opengraph-image');
    expect(text).not.toContain('Booking fee');
    expect(text).not.toContain('VAT');
    expect(text).not.toContain('Age limit');
  });

  it('escapes what an organiser or buyer typed', async () => {
    const { html } = await renderOrderEmail({ ...ORDER_FIXTURE, eventName: INJECTION });

    expect(html).not.toContain('<script>alert');
  });

  it('welcomes a guest, with no receipt or refund policy', async () => {
    const { subject, text } = await renderOrderEmail({ ...ORDER_FIXTURE, isGuest: true });

    expect(subject).toBe('You’re on the guest list for Riverside Festival 2027');
    expect(text).toContain(
      'Riverside Events has put you on the guest list for Riverside Festival 2027',
    );
    expect(text).toContain('ABCD2345');
    expect(text).not.toContain('£269.30');
    expect(text).not.toContain('Refunds up to 14 days before');
    expect(text).toContain('Given by Riverside Events');
  });
});

describe('attendee email', () => {
  const props = {
    site,
    language: 'en' as const,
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

  it('says who sent it, and shows the ticket with its door code', async () => {
    const { subject, html, text } = await renderAttendeeEmail(props);

    expect(subject).toBe('Ada Byron sent you a ticket for Riverside Festival');
    expect(html).toContain('src="cid:ticket-one"');
    expect(text).toContain('ABCD2345');
    expect(text).toContain('Grace Hopper');
  });

  it('counts tickets in the subject when there are several', async () => {
    const { subject } = await renderAttendeeEmail({ ...props, ticketsLeftOut: 2 });

    expect(subject).toBe('Ada Byron sent you 3 tickets for Riverside Festival');
  });

  it('has no link to the order, which would open other people’s tickets', async () => {
    const { html } = await renderAttendeeEmail(props);

    expect(html).not.toContain('/orders/');
    expect(html).not.toContain('£');
  });
});

describe('event reminder', () => {
  const props = {
    site,
    language: 'en' as const,
    eventName: 'Riverside Festival 2027',
    imageUrl: null,
    when: 'Fri, 2 Jul 2027, 16:00',
    venueName: 'Riverside Park',
    venueAddress: '',
    directionsUrl: 'https://maps.example.com',
    calendarUrl: 'https://calendar.example.com',
    firstName: 'Ada',
    organiserName: 'Riverside Events',
    orderCode: 'ML-7K3M9Q',
    startsIn: { when: 'tomorrow' as const },
    ticketCount: 2,
    url: ORDER_FIXTURE.url,
    minimumAge: null,
  };

  it('says when, links to the tickets, and carries no QR code', async () => {
    const { subject, html, text } = await renderEventReminderEmail(props);

    expect(subject).toBe('Riverside Festival 2027 is tomorrow: your tickets');
    expect(html).toContain(`href="${ORDER_FIXTURE.url}"`);
    expect(html).not.toContain('cid:');
    expect(text).toContain('Keep your 2 tickets handy');
    expect(text).not.toContain('Bring ID');
  });

  it("says the door's challenge age from the constant, in both languages", async () => {
    const english = await renderEventReminderEmail({ ...props, minimumAge: 18 });
    const nepali = await renderEventReminderEmail({ ...props, language: 'ne', minimumAge: 18 });

    expect(english.text).toContain(`look under ${String(CHALLENGE_AGE)}`);
    expect(nepali.text).toContain('२५');
  });

  it('mentions ID only for an age-limited event', async () => {
    const { text } = await renderEventReminderEmail({ ...props, minimumAge: 18 });

    expect(text).toContain('18 and over');
  });
});

describe('buyer notices', () => {
  const lateRefund = {
    site,
    language: 'en' as const,
    firstName: 'Ada',
    eventName: 'Riverside Festival',
    organiserName: 'Riverside Events',
    amount: '£20.65',
    eventUrl: `${site.webUrl}/e/riverside`,
  };

  it('explains a refund for paying too late, with nothing to scan', async () => {
    const { subject, text } = await renderLatePaymentRefundEmail({
      ...lateRefund,
      reason: 'SOLD_OUT',
    });

    expect(subject).toBe('We’ve refunded your £20.65 for Riverside Festival');
    expect(text).toContain('after your time to pay had ended');
    expect(text).toContain('You don’t have tickets for this order');
  });

  it('explains a refund for a payment that could not become an order', async () => {
    const { subject, text } = await renderLatePaymentRefundEmail({
      ...lateRefund,
      reason: 'NOT_ISSUED',
    });

    expect(subject).toBe('We’ve refunded your £20.65 for Riverside Festival');
    expect(text).toContain('we couldn’t issue tickets for it');
    expect(text).not.toContain('someone else');
  });

  it('says money sent back by hand is on its way, to the wallet it came from', async () => {
    const { subject, text } = await renderLatePaymentRefundEmail({
      ...lateRefund,
      amount: 'Rs 1,575',
      reason: 'SOLD_OUT',
      byHandThrough: 'eSewa',
    });

    expect(subject).toBe('We’re refunding your Rs 1,575 for Riverside Festival');
    expect(text).toContain('back to the eSewa account you paid from');
    expect(text).not.toContain('We’ve refunded');
  });

  it('tells a named holder their ticket no longer works, and who to ask', async () => {
    const { subject, text } = await renderTicketHolderRefundEmail({
      site,
      language: 'en',
      holderName: 'Grace',
      buyerName: 'Ada Byron',
      eventName: 'Riverside Festival',
      organiserName: 'Riverside Events',
      ticketCount: 2,
    });

    expect(subject).toBe('2 of your tickets for Riverside Festival no longer work');
    expect(text).toContain('Any money goes back to Ada Byron');
    expect(text).not.toContain('£');
  });

  it('says a card refund takes working days, and a wallet’s goes back to the wallet', async () => {
    const notice = {
      site,
      language: 'en' as const,
      amount: 'Rs 1,575',
      isEventCancelled: false,
      voided: 1,
      isWhole: true,
      eventName: 'Dhun Nights',
      organiserName: 'Dhun Live',
      orderCode: 'ML-7K3M9Q',
      url: null,
    };
    const card = await renderRefundNoticeEmail({ ...notice, provider: 'STRIPE' });
    const wallet = await renderRefundNoticeEmail({ ...notice, provider: 'KHALTI' });

    expect(card.text).toContain('back to the card you paid with');
    expect(wallet.text).toContain('back to the Khalti account you paid from');
    expect(wallet.text).not.toContain('card');
    expect(wallet.text).toContain('Your tickets for this order no longer work.');
  });

  it('shows the lookup code as text', async () => {
    const { subject, text } = await renderTicketLookupEmail({
      site,
      language: 'en',
      code: 'K7M2QX',
      minutes: 15,
    });

    expect(subject).toBe('K7M2QX is your Mela code');
    expect(text).toContain('K7M2QX');
    expect(text).toContain('15 minutes');
  });
});

describe('a household’s invitation (ADR 0015)', () => {
  const invitation = {
    site,
    functionName: 'आरवको व्रतबन्ध',
    householdName: 'Bhandari family',
    date: '2026-12-19',
    place: { localLevel: 'Budhanilkantha', ward: 4 },
    link: `${site.webUrl}/ne/i/0198c0de-0000-7000-8000-000000000001#k3y`,
  };

  it('names the function, the day and the place, and opens the household’s own link', async () => {
    const { subject, html, text } = await renderFunctionInvitationEmail({
      ...invitation,
      language: 'en',
    });

    expect(subject).toBe('आरवको व्रतबन्ध: you’re invited');
    expect(text).toContain('Bhandari family, open your invitation');
    expect(text).toContain('Budhanilkantha, ward 4');
    expect(text).toContain('Sat 19 Dec');
    expect(html).toContain(`href="${invitation.link}"`);
    expect(html).toContain(`href="${site.webUrl}/app"`);
  });

  it('says what isn’t decided yet, and names a palace by its name', async () => {
    const { subject, text } = await renderFunctionInvitationEmail({
      ...invitation,
      language: 'en',
      functionName: '',
      date: null,
      place: { venue: 'Utsav Party Palace' },
    });

    expect(subject).toBe('You’re invited');
    expect(text).toContain('Still to be decided');
    expect(text).toContain('Utsav Party Palace');
    expect(text).toContain('A family added your address');
  });

  it('is in Nepali for a Nepali reader, with the Nepali app page', async () => {
    const { subject, html, text } = await renderFunctionInvitationEmail({
      ...invitation,
      language: 'ne',
    });

    expect(subject).toBe('आरवको व्रतबन्ध: तपाईंलाई निम्तो छ');
    expect(text).toContain('Budhanilkantha, वडा नं. ४');
    expect(html).toContain(`href="${site.webUrl}/ne/app"`);
  });

  it('escapes what a family typed', async () => {
    const { html } = await renderFunctionInvitationEmail({
      ...invitation,
      language: 'en',
      functionName: INJECTION,
      householdName: INJECTION,
    });

    expect(html).not.toContain(INJECTION);
  });
});

describe('my data code emails', () => {
  const args = { site, language: 'en', code: 'R4T9WP', minutes: 15 } as const;

  it('shows the code as text, and how long it works', async () => {
    const { subject, text } = await renderBuyerDataEmail(args);

    expect(subject).toBe('R4T9WP is your Mela code');
    expect(text).toContain('R4T9WP');
    expect(text).toContain('15 minutes');
  });

  it('says a copy is a download, and that nobody can see it without the code', async () => {
    const { text } = await renderBuyerDataEmail(args);

    expect(text).toContain('download everything we hold about you');
    expect(text).toContain('Nobody can see your data without this code');
    expect(text).not.toContain('cannot be undone');
  });

  it('warns that deleting cannot be undone, and says what has to stay', async () => {
    const { text } = await renderErasureCodeEmail(args);

    expect(text).toContain('cannot be undone');
    expect(text).toContain('Nobody can delete your data without this code');
    expect(text).not.toContain('download everything');
  });

  it('is told apart from a copy by its eyebrow, so nobody deletes by accident', async () => {
    const copy = await renderBuyerDataEmail(args);
    const erasure = await renderErasureCodeEmail(args);

    expect(copy.html).toContain('Your data');
    expect(erasure.html).toContain('Delete my data');
    expect(copy.html).not.toContain('Delete my data');
  });

  it('is in Nepali for a Nepali reader, from the code to the warning', async () => {
    const { subject, text } = await renderErasureCodeEmail({ ...args, language: 'ne' });

    expect(subject).toContain('R4T9WP');
    expect(text).toMatch(/[\u0900-\u097F]/);
    expect(text).toContain('R4T9WP');
  });
});

describe('numbers the code owns', () => {
  it('says how many days an invitation works, from the constant the API enforces', async () => {
    const { text } = await renderInvitationEmail({
      site,
      language: 'en',
      organizationName: 'Riverside Events',
      inviterName: 'Alex Morgan',
      role: 'door_staff',
      url: `${site.dashboardUrl}/invite#token`,
    });

    expect(text).toContain(`This link works for ${String(INVITATION_VALID_DAYS)} days`);
  });
});

describe('account emails', () => {
  it('welcomes a new person with the steps to a first sale', async () => {
    const { subject, html, text } = await renderWelcomeEmail({
      language: 'en',
      site,
      name: 'Alex',
    });

    expect(subject).toBe('Welcome to Mela');
    expect(html).toContain(`href="${site.dashboardUrl}"`);
    expect(text).toContain('Connect Stripe');
  });

  it('warns when two-step verification is turned off', async () => {
    const { subject, text } = await renderTwoFactorChangedEmail({
      language: 'en',
      site,
      name: 'Alex',
      isEnabled: false,
      when: '3 Nov 2026, 18:42',
    });

    expect(subject).toBe('Two-step verification was turned off');
    expect(text).toContain('Wasn’t you?');
  });

  it('escapes a name', async () => {
    const { html } = await renderWelcomeEmail({ site, language: 'en', name: INJECTION });

    expect(html).not.toContain('<script>alert');
  });
});

describe('team emails', () => {
  it('says who invited you, to what, and what the role can do', async () => {
    const { subject, html, text } = await renderInvitationEmail({
      language: 'en',
      site,
      organizationName: 'Riverside Events',
      inviterName: 'Alex',
      role: 'door_staff',
      url: `${site.dashboardUrl}/invite#token`,
    });

    expect(subject).toBe('Join Riverside Events on Mela');
    expect(html).toContain(`href="${site.dashboardUrl}/invite#token"`);
    expect(text).toContain('Alex invited you');
    expect(text).toContain('door staff');
    expect(text).toContain('Scans tickets');
  });

  it('escapes an organisation’s name', async () => {
    const { html } = await renderInvitationEmail({
      language: 'en',
      site,
      organizationName: INJECTION,
      inviterName: 'Alex',
      role: 'admin',
      url: 'https://x',
    });

    expect(html).not.toContain('<script>alert');
  });

  it('names the old and new role', async () => {
    const { subject, text } = await renderRoleChangedEmail({
      language: 'en',
      site,
      name: 'Sam',
      organizationName: 'Riverside Events',
      before: 'door_staff',
      after: 'finance',
      changedBy: 'Alex',
    });

    expect(subject).toBe('Your role at Riverside Events is now Finance');
    expect(text).toContain('Door staff');
    expect(text).toContain('Alex made you finance');
  });

  it('tells someone they were removed, and that their own tickets are fine', async () => {
    const { subject, text } = await renderRemovedFromTeamEmail({
      language: 'en',
      site,
      name: 'Sam',
      organizationName: 'Riverside Events',
      removedBy: 'Alex',
    });

    expect(subject).toBe('You’ve been removed from Riverside Events');
    expect(text).toContain('Tickets you bought aren’t affected');
  });

  it('lists what stopped a scheduled publish', async () => {
    const { subject, html, text } = await renderPublishFailedEmail({
      language: 'en',
      site,
      name: 'Alex',
      organizationName: 'Riverside Events',
      eventName: 'Community Picnic',
      scheduledFor: '3 Nov 2026, 09:00',
      missing: ['Choose a refund policy'],
      url: `${site.dashboardUrl}/events/123`,
    });

    expect(subject).toBe('Community Picnic didn’t go on sale');
    expect(html).toContain(`href="${site.dashboardUrl}/events/123"`);
    expect(text).toContain('Choose a refund policy.');
  });

  it('tells the team what a cancelled event owes, and where to refund it', async () => {
    const { subject, html, text } = await renderRefundsOwedEmail({
      language: 'en',
      site,
      name: 'Alex',
      organizationName: 'Riverside Events',
      eventName: 'Riverside Festival 2027',
      orders: 1,
      amount: '£20.65',
      url: `${site.dashboardUrl}/events/riverside-festival-2027`,
    });

    expect(subject).toBe('Riverside Festival 2027 is cancelled: £20.65 to refund');
    expect(html).toContain(`href="${site.dashboardUrl}/events/riverside-festival-2027"`);
    expect(text).toContain('1 buyer is owed £20.65');
  });

  it.each([
    ['ACTIVE', 'Payouts are active for Riverside Events'],
    ['ACTION_NEEDED', 'Stripe needs something from Riverside Events'],
    ['IN_REVIEW', 'Payouts for Riverside Events are in review'],
    ['DISCONNECTED', "Riverside Events can't take payments any more"],
  ] as const)('has a subject for payouts that are %s', async (after, subject) => {
    const email = await renderPayoutsChangedEmail({
      language: 'en',
      site,
      url: `${site.dashboardUrl}/settings/payments`,
      name: 'Alex',
      organizationName: 'Riverside Events',
      before: 'NOT_CONNECTED',
      after,
    });

    expect(email.subject).toBe(subject);
  });
});

/** Phrases that would mean a piece of a Nepali email was left in English. */
const ENGLISH = [
  'Your ticket',
  'View your tickets',
  'Find my tickets',
  'Good to know',
  'Door code',
  'It carries no marketing',
  'Questions about this booking',
  'Find Mela on',
];

describe.each(Object.entries(NEPALI_FIXTURES))('%s in Nepali', (_, render) => {
  it('is Nepali from the subject to the footer, with the frame’s language set', async () => {
    const { subject, html, text } = await render();

    expect(subject).toMatch(/[\u0900-\u097F]/);
    expect(html).toContain('lang="ne-NP"');
    expect(text).toContain('यसमा कुनै विज्ञापन छैन');
    expect(text).toContain('मेलालाई यहाँ भेट्नुहोस्');

    for (const phrase of ENGLISH) {
      expect(text).not.toContain(phrase);
    }
  });
});

describe('a buyer’s email in Nepali', () => {
  it('links to the Nepali pages, and counts in Nepali digits', async () => {
    const { subject, html, text } = await renderOrderEmail({ ...ORDER_FIXTURE, language: 'ne' });

    expect(subject).toBe('Riverside Festival 2027 का लागि तपाईंका टिकट');
    expect(html).toContain(`href="${site.webUrl}/ne/find-tickets"`);
    expect(html).toContain(`href="${site.webUrl}/ne/organisers"`);
    expect(text).toContain('२ मध्ये २ औं टिकट');
    expect(text).toContain('Grace Hopper का लागि');
    expect(text).toContain('£269.30');
  });

  it('says when the event is in a Nepali sentence', async () => {
    const reminder = {
      site,
      language: 'ne' as const,
      eventName: 'Dhun Nights',
      imageUrl: null,
      when: '२०२७ मार्च २०, शनि, १८:००',
      venueName: 'Jhamsikhel',
      venueAddress: '',
      directionsUrl: 'https://maps.example.com',
      calendarUrl: 'https://calendar.example.com',
      firstName: 'सरोज',
      organiserName: 'Dhun Live',
      orderCode: 'ML-7K3M9Q',
      ticketCount: 3,
      url: ORDER_FIXTURE.url,
      minimumAge: 18,
    };
    const tomorrow = await renderEventReminderEmail({
      ...reminder,
      startsIn: { when: 'tomorrow' },
    });
    const later = await renderEventReminderEmail({
      ...reminder,
      startsIn: { when: 'on', date: '२०२७ मार्च २०, शनि' },
    });

    expect(tomorrow.subject).toBe('Dhun Nights भोलि छ: तपाईंका टिकट');
    expect(tomorrow.text).toContain('आफ्ना ३ टिकट तयार राख्नुहोस्');
    expect(tomorrow.text).toContain('१८ वर्ष वा माथिका लागि');
    expect(later.subject).toBe('Dhun Nights २०२७ मार्च २०, शनि मा छ: तपाईंका टिकट');
  });
});
