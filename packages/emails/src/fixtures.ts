import {
  renderPasswordChangedEmail,
  renderPasswordResetEmail,
  renderSignInMethodEmail,
  renderTwoFactorChangedEmail,
  renderWelcomeEmail,
} from './account-emails.js';
import {
  renderAttendeeEmail,
  renderEventReminderEmail,
  renderLatePaymentRefundEmail,
  renderOrderEmail,
  renderOrderNoticeEmail,
  renderTicketHolderRefundEmail,
  renderTicketLookupEmail,
} from './buyer-emails.js';
import type { EmailSite } from './components/layout.js';
import type { RenderedEmail } from './render.js';
import {
  renderInvitationEmail,
  renderPayoutsChangedEmail,
  renderPublishFailedEmail,
  renderRemovedFromTeamEmail,
  renderRoleChangedEmail,
} from './team-emails.js';
import type { OrderEmailProps } from './templates/order-email.js';

/**
 * One example of every email, with the seed's names, for tests and `pnpm emails:preview`. Ticket
 * images are `cid:` references, so a preview has to supply a stand-in for each.
 */
export const PREVIEW_SITE: EmailSite = {
  webUrl: 'http://localhost:3000',
  dashboardUrl: 'http://localhost:3001',
};

const GRACE = {
  name: 'Weekend Pass',
  code: 'EFGH6789',
  imageId: 'ticket-two',
  holderName: 'Grace Hopper',
};

const event = {
  eventName: 'Riverside Festival 2027',
  imageUrl: `${PREVIEW_SITE.webUrl}/opengraph-image.png`,
  when: 'Fri, 2 Jul 2027, 16:00',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road, Bristol',
  directionsUrl: 'https://www.google.com/maps/search/?api=1&query=Riverside%20Park%2C%20Bristol',
  calendarUrl: 'https://calendar.google.com/calendar/render?action=TEMPLATE',
};

export const ORDER_FIXTURE: OrderEmailProps = {
  site: PREVIEW_SITE,
  ...event,
  firstName: 'Ada',
  organiserName: 'Riverside Events',
  orderCode: 'TP-7K3M9Q',
  paidOn: '1 Nov 2026',
  lines: [
    { name: 'Weekend Pass', quantity: 2, choices: [], total: '£240.00' },
    { name: 'Festival T-Shirt', quantity: 1, choices: ['Large'], total: '£25.00' },
  ],
  bookingFee: '£4.30',
  vat: '£44.88',
  total: '£269.30',
  tickets: [
    { name: 'Weekend Pass', code: 'ABCD2345', imageId: 'ticket-one', holderName: null },
    GRACE,
  ],
  ticketsLeftOut: 0,
  url: `${PREVIEW_SITE.webUrl}/orders/TP-7K3M9Q#token`,
  refundPolicy: 'Refunds up to 14 days before the event.',
  minimumAge: 18,
};

export const EMAIL_FIXTURES: Record<string, () => Promise<RenderedEmail>> = {
  'order-confirmation': () => renderOrderEmail(ORDER_FIXTURE),
  'guest-list': () =>
    renderOrderEmail({
      ...ORDER_FIXTURE,
      isGuest: true,
      tickets: ORDER_FIXTURE.tickets.slice(0, 1),
    }),
  'attendee-tickets': () =>
    renderAttendeeEmail({
      site: PREVIEW_SITE,
      ...event,
      buyerName: 'Ada Byron',
      organiserName: 'Riverside Events',
      tickets: [GRACE],
      ticketsLeftOut: 0,
      refundPolicy: 'Refunds up to 14 days before the event.',
      minimumAge: 18,
    }),
  'event-reminder': () =>
    renderEventReminderEmail({
      site: PREVIEW_SITE,
      ...event,
      firstName: 'Ada',
      organiserName: 'Riverside Events',
      orderCode: 'TP-7K3M9Q',
      startsIn: 'tomorrow',
      ticketCount: 2,
      url: ORDER_FIXTURE.url,
      minimumAge: 18,
    }),
  refund: () =>
    renderOrderNoticeEmail({
      site: PREVIEW_SITE,
      subject: 'Your refund of £120.00',
      eyebrow: 'Refund',
      heading: 'We’ve refunded £120.00',
      paragraphs: [
        'It goes back to the card you paid with, and usually arrives within 5 to 10 working days.',
        '1 of your tickets no longer works. Any others are still valid.',
      ],
      highlight: { label: 'Refunded', value: '£120.00' },
      eventName: event.eventName,
      organiserName: 'Riverside Events',
      orderCode: 'TP-7K3M9Q',
      url: ORDER_FIXTURE.url,
    }),
  'order-cancelled': () =>
    renderOrderNoticeEmail({
      site: PREVIEW_SITE,
      subject: 'Your order TP-7K3M9Q was cancelled',
      eyebrow: 'Order cancelled',
      heading: 'Your order was cancelled',
      paragraphs: ['This event has been cancelled.', 'Your tickets for this order no longer work.'],
      eventName: event.eventName,
      organiserName: 'Riverside Events',
      orderCode: 'TP-7K3M9Q',
      url: null,
    }),
  'late-payment-refund': () =>
    renderLatePaymentRefundEmail({
      site: PREVIEW_SITE,
      firstName: 'Ada',
      eventName: event.eventName,
      organiserName: 'Riverside Events',
      amount: '£122.15',
      eventUrl: `${PREVIEW_SITE.webUrl}/e/riverside-festival-2027`,
    }),
  'ticket-holder-refund': () =>
    renderTicketHolderRefundEmail({
      site: PREVIEW_SITE,
      holderName: 'Grace',
      buyerName: 'Ada Byron',
      eventName: event.eventName,
      organiserName: 'Riverside Events',
      ticketCount: 1,
    }),
  'find-my-tickets-code': () =>
    renderTicketLookupEmail({ site: PREVIEW_SITE, code: 'K7M2QX', minutes: 15 }),
  welcome: () => renderWelcomeEmail({ site: PREVIEW_SITE, name: 'Alex' }),
  'password-reset': () =>
    renderPasswordResetEmail({
      site: PREVIEW_SITE,
      name: 'Alex',
      url: `${PREVIEW_SITE.dashboardUrl}/reset-password#token`,
      minutes: 30,
    }),
  'password-changed': () =>
    renderPasswordChangedEmail({
      site: PREVIEW_SITE,
      name: 'Alex',
      resetUrl: `${PREVIEW_SITE.dashboardUrl}/forgot-password`,
    }),
  'two-factor-on': () =>
    renderTwoFactorChangedEmail({
      site: PREVIEW_SITE,
      name: 'Alex',
      isEnabled: true,
      when: '3 Nov 2026, 18:42 GMT',
    }),
  'two-factor-off': () =>
    renderTwoFactorChangedEmail({
      site: PREVIEW_SITE,
      name: 'Alex',
      isEnabled: false,
      when: '3 Nov 2026, 18:42 GMT',
    }),
  'sign-in-connected': () =>
    renderSignInMethodEmail({
      site: PREVIEW_SITE,
      name: 'Alex',
      provider: 'google',
      isConnected: true,
      when: '3 Nov 2026, 18:42 GMT',
    }),
  'sign-in-disconnected': () =>
    renderSignInMethodEmail({
      site: PREVIEW_SITE,
      name: 'Alex',
      provider: 'google',
      isConnected: false,
      when: '3 Nov 2026, 18:42 GMT',
    }),
  invitation: () =>
    renderInvitationEmail({
      site: PREVIEW_SITE,
      organizationName: 'Riverside Events',
      inviterName: 'Alex Morgan',
      role: 'door_staff',
      url: `${PREVIEW_SITE.dashboardUrl}/invite#token`,
    }),
  'role-changed': () =>
    renderRoleChangedEmail({
      site: PREVIEW_SITE,
      name: 'Sam',
      organizationName: 'Riverside Events',
      before: 'door_staff',
      after: 'event_manager',
      changedBy: 'Alex Morgan',
    }),
  'removed-from-team': () =>
    renderRemovedFromTeamEmail({
      site: PREVIEW_SITE,
      name: 'Sam',
      organizationName: 'Riverside Events',
      removedBy: 'Alex Morgan',
    }),
  'publish-failed': () =>
    renderPublishFailedEmail({
      site: PREVIEW_SITE,
      name: 'Alex',
      organizationName: 'Riverside Events',
      eventName: 'Community Picnic',
      scheduledFor: 'Tue, 3 Nov 2026, 09:00',
      missing: ['Put at least one ticket on sale', 'Choose a refund policy'],
      url: `${PREVIEW_SITE.dashboardUrl}/events/community-picnic`,
    }),
  'payouts-action-needed': () =>
    renderPayoutsChangedEmail({
      site: PREVIEW_SITE,
      name: 'Alex',
      organizationName: 'Riverside Events',
      before: 'ACTIVE',
      after: 'ACTION_NEEDED',
    }),
  'payouts-active': () =>
    renderPayoutsChangedEmail({
      site: PREVIEW_SITE,
      name: 'Alex',
      organizationName: 'Riverside Events',
      before: 'IN_REVIEW',
      after: 'ACTIVE',
    }),
};
