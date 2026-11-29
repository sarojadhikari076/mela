import type { Language } from '@mela/contracts';

import {
  renderSignInMethodEmail,
  renderTwoFactorChangedEmail,
  renderWelcomeEmail,
} from './account-emails.js';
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
  renderOrderCancelledEmail,
  renderRefundNoticeEmail,
  renderTicketHolderRefundEmail,
} from './buyer-notices.js';
import { renderComplaintReceivedEmail, renderComplaintReplyEmail } from './complaint-emails.js';
import type { EmailSite } from './components/layout.js';
import { renderFunctionInvitationEmail } from './invitation-emails.js';
import {
  renderIssueReceivedEmail,
  renderIssueUpdateEmail,
  renderUrgentIssueEmail,
} from './issue-emails.js';
import {
  renderAccountDisabledEmail,
  renderEventTakenDownEmail,
  renderOrganizationSuspendedEmail,
  renderRefundByHandEmail,
  renderTwoFactorResetEmail,
} from './platform-emails.js';
import type { RenderedEmail } from './render.js';
import {
  renderInvitationEmail,
  renderPayoutsChangedEmail,
  renderRefundsOwedEmail,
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
  // Two of the accounts, so a preview shows the footer's line (decision 650).
  social: [
    { network: 'facebook', name: 'Facebook', url: 'https://www.facebook.com/melatickets' },
    { network: 'instagram', name: 'Instagram', url: 'https://www.instagram.com/melatickets' },
  ],
};

/** A stand-in for `SUPPORT_EMAIL`, which is unset until there is a domain (doc 16). */
const SUPPORT_EMAIL = 'support@mela.local';

const GRACE = {
  name: 'Weekend Pass',
  code: 'EFGH6789',
  imageId: 'ticket-two',
  holderName: 'Grace Hopper',
};

const event = {
  eventName: 'Riverside Festival 2027',
  imageUrl: `${PREVIEW_SITE.webUrl}/en/opengraph-image`,
  when: 'Fri, 2 Jul 2027, 16:00',
  venueName: 'Riverside Park',
  venueAddress: '1 River Road, Bristol',
  directionsUrl: 'https://www.google.com/maps/search/?api=1&query=Riverside%20Park%2C%20Bristol',
  calendarUrl: 'https://calendar.google.com/calendar/render?action=TEMPLATE',
};

export const ORDER_FIXTURE: OrderEmailProps & { language: Language } = {
  site: PREVIEW_SITE,
  language: 'en',
  ...event,
  firstName: 'Ada',
  organiserName: 'Riverside Events',
  orderCode: 'ML-7K3M9Q',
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
  url: `${PREVIEW_SITE.webUrl}/orders/ML-7K3M9Q#token`,
  refundPolicy: 'Refunds up to 14 days before the event.',
  minimumAge: 18,
};

/** Every email a buyer gets, in one language: English for the checks below, Nepali beside it. */
function buyerFixtures(language: Language): Record<string, () => Promise<RenderedEmail>> {
  return {
    'order-confirmation': () => renderOrderEmail({ ...ORDER_FIXTURE, language }),
    'guest-list': () =>
      renderOrderEmail({
        ...ORDER_FIXTURE,
        language,
        isGuest: true,
        tickets: ORDER_FIXTURE.tickets.slice(0, 1),
      }),
    'attendee-tickets': () =>
      renderAttendeeEmail({
        site: PREVIEW_SITE,
        language,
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
        language,
        ...event,
        firstName: 'Ada',
        organiserName: 'Riverside Events',
        orderCode: 'ML-7K3M9Q',
        startsIn: { when: 'tomorrow' },
        ticketCount: 2,
        url: ORDER_FIXTURE.url,
        minimumAge: 18,
      }),
    refund: () =>
      renderRefundNoticeEmail({
        site: PREVIEW_SITE,
        language,
        amount: '£120.00',
        isEventCancelled: false,
        provider: 'STRIPE',
        voided: 1,
        isWhole: false,
        eventName: event.eventName,
        organiserName: 'Riverside Events',
        orderCode: 'ML-7K3M9Q',
        url: ORDER_FIXTURE.url,
      }),
    'order-cancelled': () =>
      renderOrderCancelledEmail({
        site: PREVIEW_SITE,
        language,
        isEventCancelled: true,
        eventName: event.eventName,
        organiserName: 'Riverside Events',
        orderCode: 'ML-7K3M9Q',
        url: null,
      }),
    'late-payment-refund': () =>
      renderLatePaymentRefundEmail({
        site: PREVIEW_SITE,
        language,
        firstName: 'Ada',
        eventName: event.eventName,
        organiserName: 'Riverside Events',
        amount: '£122.15',
        eventUrl: `${PREVIEW_SITE.webUrl}/e/riverside-festival-2027`,
        reason: 'SOLD_OUT',
      }),
    'ticket-holder-refund': () =>
      renderTicketHolderRefundEmail({
        site: PREVIEW_SITE,
        language,
        holderName: 'Grace',
        buyerName: 'Ada Byron',
        eventName: event.eventName,
        organiserName: 'Riverside Events',
        ticketCount: 1,
      }),
    'find-my-tickets-code': () =>
      renderTicketLookupEmail({ site: PREVIEW_SITE, language, code: 'K7M2QX', minutes: 15 }),
    'my-data-copy-code': () =>
      renderBuyerDataEmail({ site: PREVIEW_SITE, language, code: 'R4T9WP', minutes: 15 }),
    'my-data-erasure-code': () =>
      renderErasureCodeEmail({ site: PREVIEW_SITE, language, code: 'R4T9WP', minutes: 15 }),
  };
}

/** A household's invitation (ADR 0015), to a function at home and to a palace's. */
function invitationFixtures(language: Language): Record<string, () => Promise<RenderedEmail>> {
  return {
    'function-invitation': () =>
      renderFunctionInvitationEmail({
        site: PREVIEW_SITE,
        language,
        functionName: 'आरवको व्रतबन्ध',
        householdName: 'Bhandari family, Dhulikhel',
        date: '2026-12-19',
        place: { localLevel: 'Budhanilkantha', ward: 4 },
        link: `${PREVIEW_SITE.webUrl}/ne/i/0198c0de-0000-7000-8000-000000000001#k3y`,
      }),
    'function-invitation-palace': () =>
      renderFunctionInvitationEmail({
        site: PREVIEW_SITE,
        language,
        functionName: 'Shrestha family',
        householdName: 'Thapa family',
        date: null,
        place: { venue: 'Utsav Party Palace' },
        link: `${PREVIEW_SITE.webUrl}/ne/i/0198c0de-0000-7000-8000-000000000002#k3y`,
      }),
  };
}

/** A buyer's complaint to Mela: the receipt with its due date, and Mela's reply (decision 501). */
function complaintFixtures(language: Language): Record<string, () => Promise<RenderedEmail>> {
  return {
    'complaint-received': () =>
      renderComplaintReceivedEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Ada',
        reference: 'CMP-7KQ2M9',
        dueDate: '27 November 2026',
        message: 'I was charged twice for one ticket to Riverside Festival 2027.',
      }),
    'complaint-reply': () =>
      renderComplaintReplyEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Ada',
        reference: 'CMP-7KQ2M9',
        reply:
          'We found the second charge and refunded it today. It reaches your card in five to ten days.',
      }),
  };
}

/** Attendee reports: the reporter's receipt and updates, and the team's urgent notice. */
function reportFixtures(language: Language): Record<string, () => Promise<RenderedEmail>> {
  return {
    ...complaintFixtures(language),
    'issue-received': () =>
      renderIssueReceivedEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Ada',
        reference: 'IR-7KQ2M9',
        kindLabel: 'Lost something',
        summary: 'Blue rucksack with a laptop, left by the main stage bar',
        eventName: 'Riverside Festival 2027',
        organiserName: 'Riverside Events',
        isUrgent: false,
        url: `${PREVIEW_SITE.webUrl}/issues/IR-7KQ2M9#preview-token`,
      }),
    'issue-reply': () =>
      renderIssueUpdateEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Ada',
        reference: 'IR-7KQ2M9',
        eventName: 'Riverside Festival 2027',
        organiserName: 'Riverside Events',
        update: 'REPLY',
        message:
          'We have a blue rucksack at the information tent by the main gate. Bring your ticket and tell us what’s inside, and we’ll hand it over.',
        url: `${PREVIEW_SITE.webUrl}/issues/IR-7KQ2M9#preview-token`,
      }),
    'issue-resolved': () =>
      renderIssueUpdateEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Ada',
        reference: 'IR-7KQ2M9',
        eventName: 'Riverside Festival 2027',
        organiserName: 'Riverside Events',
        update: 'RESOLVED',
        message: null,
        url: `${PREVIEW_SITE.webUrl}/issues/IR-7KQ2M9#preview-token`,
      }),
    'issue-urgent': () =>
      renderUrgentIssueEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Sam',
        organizationName: 'Riverside Events',
        reference: 'IR-3HV8WD',
        kindLabel: 'Safety concern',
        summary: 'Crowd crush near the front barrier at the main stage',
        location: 'Main stage, front left',
        eventName: 'Riverside Festival 2027',
        url: `${PREVIEW_SITE.dashboardUrl}/issues?issue=preview`,
      }),
  };
}

/** A person’s own account: the welcome, two-step and sign-in methods. */
function accountFixtures(language: Language): Record<string, () => Promise<RenderedEmail>> {
  return {
    welcome: () => renderWelcomeEmail({ language, site: PREVIEW_SITE, name: 'Alex' }),
    'two-factor-on': () =>
      renderTwoFactorChangedEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Alex',
        isEnabled: true,
        when: '3 Nov 2026, 18:42 GMT',
      }),
    'two-factor-off': () =>
      renderTwoFactorChangedEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Alex',
        isEnabled: false,
        when: '3 Nov 2026, 18:42 GMT',
      }),
    'sign-in-connected': () =>
      renderSignInMethodEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Alex',
        provider: 'google',
        isConnected: true,
        when: '3 Nov 2026, 18:42 GMT',
      }),
    'sign-in-disconnected': () =>
      renderSignInMethodEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Alex',
        provider: 'google',
        isConnected: false,
        when: '3 Nov 2026, 18:42 GMT',
      }),
  };
}

/** The team’s notices: invitations, roles, publishing, refunds and payouts. */
function teamFixtures(language: Language): Record<string, () => Promise<RenderedEmail>> {
  return {
    invitation: () =>
      renderInvitationEmail({
        language,
        site: PREVIEW_SITE,
        organizationName: 'Riverside Events',
        inviterName: 'Alex Morgan',
        role: 'door_staff',
        url: `${PREVIEW_SITE.dashboardUrl}/invite#token`,
      }),
    'role-changed': () =>
      renderRoleChangedEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Sam',
        organizationName: 'Riverside Events',
        before: 'door_staff',
        after: 'event_manager',
        changedBy: 'Alex Morgan',
      }),
    'removed-from-team': () =>
      renderRemovedFromTeamEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Sam',
        organizationName: 'Riverside Events',
        removedBy: 'Alex Morgan',
      }),
    'publish-failed': () =>
      renderPublishFailedEmail({
        language,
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
        language,
        site: PREVIEW_SITE,
        url: `${PREVIEW_SITE.dashboardUrl}/settings/payments`,
        name: 'Alex',
        organizationName: 'Riverside Events',
        before: 'ACTIVE',
        after: 'ACTION_NEEDED',
      }),
    'payouts-active': () =>
      renderPayoutsChangedEmail({
        language,
        site: PREVIEW_SITE,
        url: `${PREVIEW_SITE.dashboardUrl}/settings/payments`,
        name: 'Alex',
        organizationName: 'Riverside Events',
        before: 'IN_REVIEW',
        after: 'ACTIVE',
      }),
    'refunds-owed': () =>
      renderRefundsOwedEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Alex',
        organizationName: 'Riverside Events',
        eventName: 'Riverside Festival 2027',
        orders: 495,
        amount: '£54,234.17',
        url: `${PREVIEW_SITE.dashboardUrl}/events/riverside-festival-2027`,
      }),
    'payouts-disconnected': () =>
      renderPayoutsChangedEmail({
        language,
        site: PREVIEW_SITE,
        url: `${PREVIEW_SITE.dashboardUrl}/settings/payments`,
        name: 'Alex',
        organizationName: 'Riverside Events',
        before: 'ACTIVE',
        after: 'DISCONNECTED',
      }),
  };
}

/** Mela staff’s notices to the person they acted on. */
function staffFixtures(language: Language): Record<string, () => Promise<RenderedEmail>> {
  return {
    'platform-organization-suspended': () =>
      renderOrganizationSuspendedEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Alex',
        organizationName: 'Riverside Events',
        reason: 'Chargebacks over the threshold for two months running',
        supportEmail: SUPPORT_EMAIL,
      }),
    'platform-event-taken-down': () =>
      renderEventTakenDownEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Alex',
        organizationName: 'Riverside Events',
        eventName: 'Riverside Festival 2027',
        reason: 'Reported as a duplicate listing',
        supportEmail: SUPPORT_EMAIL,
      }),
    'platform-account-disabled': () =>
      renderAccountDisabledEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Alex',
        reason: 'Signed up to resell tickets at a markup',
        supportEmail: SUPPORT_EMAIL,
      }),
    'platform-two-factor-reset': () =>
      renderTwoFactorResetEmail({
        language,
        site: PREVIEW_SITE,
        name: 'Alex',
        reason: 'Identity checked on a call, phone and backup codes lost',
        supportEmail: SUPPORT_EMAIL,
      }),
  };
}

export const EMAIL_FIXTURES: Record<string, () => Promise<RenderedEmail>> = {
  ...reportFixtures('en'),
  ...accountFixtures('en'),
  ...teamFixtures('en'),
  ...staffFixtures('en'),
  ...buyerFixtures('en'),
  ...invitationFixtures('en'),
  // To Mela's own support inbox, which reads English, so it has no Nepali preview.
  'refund-by-hand': () =>
    renderRefundByHandEmail({
      site: PREVIEW_SITE,
      providerName: 'eSewa',
      amount: 'Rs 1,575',
      transactionId: '0197a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b-0-9f3c2a1b-157500',
      eventName: 'Dhun Nights',
      organiserName: 'Dhun Live',
      checkoutId: '0197a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b',
      reason: 'SOLD_OUT',
    }),
};

/** Every email in Nepali (decisions 440 and 442), previewed beside the English as `ne-*`. */
export const NEPALI_FIXTURES: Record<string, () => Promise<RenderedEmail>> = {
  ...reportFixtures('ne'),
  ...accountFixtures('ne'),
  ...teamFixtures('ne'),
  ...staffFixtures('ne'),
  ...buyerFixtures('ne'),
  ...invitationFixtures('ne'),
};
