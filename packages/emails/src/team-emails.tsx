import { ORGANIZATION_ROLE_LABELS, type OrganizationRole } from '@ticketpulse/contracts';

import type { EmailSite } from './components/layout.js';
import { renderEmail, type RenderedEmail } from './render.js';
import { NoticeEmail } from './templates/notice-email.js';

/** Emails to the people who run an organisation, about their team, events and payouts. */

export type TeamRole = OrganizationRole;

/** What a role is called comes from contracts, so the dashboard and emails always agree. */
const ROLES: Record<TeamRole, { article: string; can: string }> = {
  owner: {
    article: 'the owner',
    can: 'Everything, including payouts and the team.',
  },
  admin: {
    article: 'an admin',
    can: 'Everything except payouts, including the team.',
  },
  event_manager: {
    article: 'an event manager',
    can: 'Creates and edits events, tickets and promotions, and reads orders.',
  },
  finance: {
    article: 'finance',
    can: 'Reads events and orders, and handles refunds and finance.',
  },
  door_staff: {
    article: 'door staff',
    can: 'Scans tickets at the events and gates they’re given.',
  },
};

type RenderInvitationEmailArgs = {
  site: EmailSite;
  organizationName: string;
  inviterName: string;
  role: TeamRole;
  url: string;
};

export function renderInvitationEmail({
  site,
  organizationName,
  inviterName,
  role,
  url,
}: RenderInvitationEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    `Join ${organizationName} on TicketPulse`,
    <NoticeEmail
      action={{ label: 'Accept invitation', url }}
      audience="organiser"
      details={[
        { label: 'Organisation', value: organizationName },
        { label: 'Invited by', value: inviterName },
        { label: 'Your role', value: ORGANIZATION_ROLE_LABELS[role] },
        { label: 'What it can do', value: ROLES[role].can },
      ]}
      eyebrow="Team invitation"
      footer="This link works for 7 days. If you weren't expecting it, you can ignore this email, and nothing will change."
      heading={`Join ${organizationName}`}
      paragraphs={[
        `${inviterName} invited you to help run events at ${organizationName} as ${ROLES[role].article}. Accept with this address, or make an account with it first.`,
      ]}
      preview={`${inviterName} invited you to ${organizationName} on TicketPulse.`}
      site={site}
    />,
  );
}

type RenderRoleChangedEmailArgs = {
  site: EmailSite;
  name: string;
  organizationName: string;
  before: TeamRole;
  after: TeamRole;
  changedBy: string;
};

export function renderRoleChangedEmail({
  site,
  name,
  organizationName,
  before,
  after,
  changedBy,
}: RenderRoleChangedEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    `Your role at ${organizationName} is now ${ORGANIZATION_ROLE_LABELS[after]}`,
    <NoticeEmail
      action={{ label: 'Open the dashboard', url: site.dashboardUrl }}
      audience="organiser"
      details={[
        { label: 'Was', value: ORGANIZATION_ROLE_LABELS[before] },
        { label: 'Now', value: ORGANIZATION_ROLE_LABELS[after] },
        { label: 'What it can do', value: ROLES[after].can },
        { label: 'Changed by', value: changedBy },
      ]}
      eyebrow={organizationName}
      footer={`You're on the team at ${organizationName}. Ask its owner or an admin about your role.`}
      heading="Your role has changed"
      paragraphs={[
        `Hi ${name}, ${changedBy} made you ${ROLES[after].article} at ${organizationName}. It applies from your next page in the dashboard.`,
      ]}
      preview={`${changedBy} made you ${ROLES[after].article} at ${organizationName}.`}
      site={site}
    />,
  );
}

type RenderRemovedFromTeamEmailArgs = {
  site: EmailSite;
  name: string;
  organizationName: string;
  removedBy: string;
};

export function renderRemovedFromTeamEmail({
  site,
  name,
  organizationName,
  removedBy,
}: RenderRemovedFromTeamEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    `You’ve been removed from ${organizationName}`,
    <NoticeEmail
      audience="organiser"
      callout={{
        tone: 'neutral',
        body: 'Your TicketPulse account still works, along with any other teams you’re on. Tickets you bought aren’t affected.',
      }}
      eyebrow={organizationName}
      footer={`You were on the team at ${organizationName}. If this is a mistake, ask its owner to invite you again.`}
      heading={`You’re no longer on ${organizationName}`}
      paragraphs={[
        `Hi ${name}, ${removedBy} removed you from ${organizationName}, so you can no longer see or change its events, orders or settings.`,
      ]}
      preview={`${removedBy} removed you from ${organizationName} on TicketPulse.`}
      site={site}
    />,
  );
}

type RenderPublishFailedEmailArgs = {
  site: EmailSite;
  name: string;
  organizationName: string;
  eventName: string;
  scheduledFor: string;
  /** What was left to do, in words. */
  missing: string[];
  url: string;
};

export function renderPublishFailedEmail({
  site,
  name,
  organizationName,
  eventName,
  scheduledFor,
  missing,
  url,
}: RenderPublishFailedEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    `${eventName} didn’t go on sale`,
    <NoticeEmail
      action={{ label: 'Fix and publish', url }}
      audience="organiser"
      callout={{
        tone: 'warning',
        title: 'Still to do',
        body:
          missing.length > 0
            ? missing.join('. ') + '.'
            : 'Open the event’s checklist to see what’s left.',
      }}
      details={[
        { label: 'Event', value: eventName },
        { label: 'Was due', value: scheduledFor },
        { label: 'Now', value: 'Draft, with no schedule' },
      ]}
      eyebrow="Scheduled publish"
      footer={`Sent to the people who manage events at ${organizationName}, because this event was scheduled to publish by itself.`}
      heading={`${eventName} is still a draft`}
      paragraphs={[
        `Hi ${name}, ${eventName} was due to go on sale, but it wasn't ready, so nothing went live and buyers can't see it yet.`,
        'Finish the checklist, then publish now or schedule a new time.',
      ]}
      preview={`${eventName} was due to go on sale, but wasn't ready. Here's what's left.`}
      site={site}
    />,
  );
}

type RenderRefundsOwedEmailArgs = {
  site: EmailSite;
  name: string;
  organizationName: string;
  eventName: string;
  orders: number;
  /** Already formatted, such as £1,240.00. */
  amount: string;
  url: string;
};

export function renderRefundsOwedEmail({
  site,
  name,
  organizationName,
  eventName,
  orders,
  amount,
  url,
}: RenderRefundsOwedEmailArgs): Promise<RenderedEmail> {
  const buyers = orders === 1 ? '1 buyer is' : `${orders.toLocaleString('en-GB')} buyers are`;

  return renderEmail(
    `${eventName} is cancelled: ${amount} to refund`,
    <NoticeEmail
      action={{ label: 'Refund everyone', url }}
      audience="organiser"
      callout={{
        tone: 'warning',
        title: 'Nothing has been refunded yet',
        body: 'Cancelling doesn’t move money. Check your Stripe balance covers it, then choose Refund everyone on the event’s page.',
      }}
      details={[
        { label: 'Event', value: eventName },
        { label: 'Orders', value: orders.toLocaleString('en-GB') },
        { label: 'Owed', value: amount },
      ]}
      eyebrow="Event cancelled"
      footer={`Sent to the owner, admins and finance at ${organizationName}, who can refund buyers.`}
      heading={`${buyers} waiting for a refund`}
      paragraphs={[
        `Hi ${name}, ${eventName} was cancelled, and ${buyers} owed ${amount} in all, booking fees included.`,
        'Each buyer is emailed as their refund goes through.',
      ]}
      preview={`${eventName} was cancelled. ${amount} is owed to buyers.`}
      site={site}
    />,
  );
}

export type PayoutState =
  'NOT_CONNECTED' | 'IN_REVIEW' | 'ACTION_NEEDED' | 'ACTIVE' | 'DISCONNECTED';

const PAYOUTS: Record<PayoutState, string> = {
  NOT_CONNECTED: 'Not connected',
  IN_REVIEW: 'In review',
  ACTION_NEEDED: 'Action needed',
  ACTIVE: 'Active',
  DISCONNECTED: 'Disconnected',
};

type PayoutCopy = {
  subject: (organization: string) => string;
  heading: string;
  body: (name: string, organization: string) => string;
  callout: { tone: 'neutral' | 'success' | 'warning' | 'danger'; title?: string; body: string };
  action: string;
};

const IN_REVIEW_COPY: PayoutCopy = {
  subject: (organization) => `Payouts for ${organization} are in review`,
  heading: 'Stripe is reviewing your account',
  body: (name, organization) =>
    `Hi ${name}, Stripe is looking at the details for ${organization}. This usually takes a day or two.`,
  callout: {
    tone: 'neutral',
    body: 'Stripe is checking your details. Nothing to do yet: we’ll email when it changes.',
  },
  action: 'Open Payouts',
};

/** One entry per status the account can move to, so a new status can't be half worded. */
const PAYOUT_COPY: Record<PayoutState, PayoutCopy> = {
  ACTIVE: {
    subject: (organization) => `Payouts are active for ${organization}`,
    heading: 'You’re ready to be paid',
    body: (name, organization) =>
      `Hi ${name}, Stripe has approved ${organization}. Ticket money now reaches your bank account on Stripe's payout schedule.`,
    callout: { tone: 'success', body: 'Published events with paid tickets can take payments.' },
    action: 'Open Payouts',
  },
  ACTION_NEEDED: {
    subject: (organization) => `Stripe needs something from ${organization}`,
    heading: 'Stripe needs a few details',
    body: (name, organization) =>
      `Hi ${name}, Stripe asked for more information about ${organization} before it can keep paying you.`,
    callout: {
      tone: 'warning',
      title: 'Sales may stop',
      body: 'Until Stripe has what it asked for, it can pause payments or payouts. Only the owner can finish it.',
    },
    action: 'Finish with Stripe',
  },
  DISCONNECTED: {
    subject: (organization) => `${organization} can't take payments any more`,
    heading: 'Your Stripe account is disconnected',
    body: (name, organization) =>
      `Hi ${name}, the Stripe account for ${organization} was closed or disconnected from TicketPulse. Paid tickets can't be sold until the owner connects Stripe again.`,
    callout: {
      tone: 'danger',
      title: 'Paid sales have stopped',
      body: 'Free tickets still work. Refunds for earlier orders go through the old account, so contact Stripe if it was closed.',
    },
    action: 'Connect Stripe again',
  },
  IN_REVIEW: IN_REVIEW_COPY,
  NOT_CONNECTED: IN_REVIEW_COPY,
};

type RenderPayoutsChangedEmailArgs = {
  site: EmailSite;
  name: string;
  organizationName: string;
  before: PayoutState;
  after: PayoutState;
  /** Settings' Payouts tab, in this organisation. */
  url: string;
};

export function renderPayoutsChangedEmail({
  site,
  name,
  organizationName,
  before,
  after,
  url,
}: RenderPayoutsChangedEmailArgs): Promise<RenderedEmail> {
  const copy = PAYOUT_COPY[after];

  return renderEmail(
    copy.subject(organizationName),
    <NoticeEmail
      action={{ label: copy.action, url }}
      audience="organiser"
      callout={copy.callout}
      details={[
        { label: 'Organisation', value: organizationName },
        { label: 'Was', value: PAYOUTS[before] },
        { label: 'Now', value: PAYOUTS[after] },
      ]}
      eyebrow="Payouts"
      footer={`Sent to the owner and finance at ${organizationName} whenever Stripe changes your payout status.`}
      heading={copy.heading}
      paragraphs={[copy.body(name, organizationName)]}
      preview={`Payouts for ${organizationName}: ${PAYOUTS[after]}.`}
      site={site}
    />,
  );
}
