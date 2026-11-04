import type { EmailSite } from './components/layout.js';
import { renderEmail, type RenderedEmail } from './render.js';
import { NoticeEmail } from './templates/notice-email.js';

/** Emails to the people who run an organisation, about their team, events and payouts. */

export type TeamRole = 'owner' | 'admin' | 'event_manager' | 'finance' | 'door_staff';

const ROLES: Record<TeamRole, { name: string; article: string; can: string }> = {
  owner: {
    name: 'Owner',
    article: 'the owner',
    can: 'Everything, including payouts and the team.',
  },
  admin: {
    name: 'Admin',
    article: 'an admin',
    can: 'Everything except payouts, including the team.',
  },
  event_manager: {
    name: 'Event manager',
    article: 'an event manager',
    can: 'Creates and edits events, tickets and promotions, and reads orders.',
  },
  finance: {
    name: 'Finance',
    article: 'finance',
    can: 'Reads events and orders, and handles refunds and finance.',
  },
  door_staff: {
    name: 'Door staff',
    article: 'door staff',
    can: 'Scans tickets at the events and gates they’re given.',
  },
};

export function renderInvitationEmail({
  site,
  organizationName,
  inviterName,
  role,
  url,
}: {
  site: EmailSite;
  organizationName: string;
  inviterName: string;
  role: TeamRole;
  url: string;
}): Promise<RenderedEmail> {
  return renderEmail(
    `Join ${organizationName} on TicketPulse`,
    <NoticeEmail
      action={{ label: 'Accept invitation', url }}
      audience="organiser"
      details={[
        { label: 'Organisation', value: organizationName },
        { label: 'Invited by', value: inviterName },
        { label: 'Your role', value: ROLES[role].name },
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

export function renderRoleChangedEmail({
  site,
  name,
  organizationName,
  before,
  after,
  changedBy,
}: {
  site: EmailSite;
  name: string;
  organizationName: string;
  before: TeamRole;
  after: TeamRole;
  changedBy: string;
}): Promise<RenderedEmail> {
  return renderEmail(
    `Your role at ${organizationName} is now ${ROLES[after].name}`,
    <NoticeEmail
      action={{ label: 'Open the dashboard', url: site.dashboardUrl }}
      audience="organiser"
      details={[
        { label: 'Was', value: ROLES[before].name },
        { label: 'Now', value: ROLES[after].name },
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

export function renderRemovedFromTeamEmail({
  site,
  name,
  organizationName,
  removedBy,
}: {
  site: EmailSite;
  name: string;
  organizationName: string;
  removedBy: string;
}): Promise<RenderedEmail> {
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

export function renderPublishFailedEmail({
  site,
  name,
  organizationName,
  eventName,
  scheduledFor,
  missing,
  url,
}: {
  site: EmailSite;
  name: string;
  organizationName: string;
  eventName: string;
  scheduledFor: string;
  /** What was left to do, in words. */
  missing: string[];
  url: string;
}): Promise<RenderedEmail> {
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

export type PayoutState = 'NOT_CONNECTED' | 'IN_REVIEW' | 'ACTION_NEEDED' | 'ACTIVE';

const PAYOUTS: Record<PayoutState, string> = {
  NOT_CONNECTED: 'Not connected',
  IN_REVIEW: 'In review',
  ACTION_NEEDED: 'Action needed',
  ACTIVE: 'Active',
};

export function renderPayoutsChangedEmail({
  site,
  name,
  organizationName,
  before,
  after,
}: {
  site: EmailSite;
  name: string;
  organizationName: string;
  before: PayoutState;
  after: PayoutState;
}): Promise<RenderedEmail> {
  const url = `${site.dashboardUrl}/settings?tab=payouts`;
  const isActive = after === 'ACTIVE';
  const needsAction = after === 'ACTION_NEEDED';

  return renderEmail(
    isActive
      ? `Payouts are active for ${organizationName}`
      : needsAction
        ? `Stripe needs something from ${organizationName}`
        : `Payouts for ${organizationName} are in review`,
    <NoticeEmail
      action={{ label: needsAction ? 'Finish with Stripe' : 'Open Payouts', url }}
      audience="organiser"
      callout={
        isActive
          ? { tone: 'success', body: 'Published events with paid tickets can take payments.' }
          : needsAction
            ? {
                tone: 'warning',
                title: 'Sales may stop',
                body: 'Until Stripe has what it asked for, it can pause payments or payouts. Only the owner can finish it.',
              }
            : {
                tone: 'neutral',
                body: 'Stripe is checking your details. Nothing to do yet: we’ll email when it changes.',
              }
      }
      details={[
        { label: 'Organisation', value: organizationName },
        { label: 'Was', value: PAYOUTS[before] },
        { label: 'Now', value: PAYOUTS[after] },
      ]}
      eyebrow="Payouts"
      footer={`Sent to the owner and finance at ${organizationName} whenever Stripe changes your payout status.`}
      heading={
        isActive
          ? 'You’re ready to be paid'
          : needsAction
            ? 'Stripe needs a few details'
            : 'Stripe is reviewing your account'
      }
      paragraphs={[
        isActive
          ? `Hi ${name}, Stripe has approved ${organizationName}. Ticket money now reaches your bank account on Stripe's payout schedule.`
          : needsAction
            ? `Hi ${name}, Stripe asked for more information about ${organizationName} before it can keep paying you.`
            : `Hi ${name}, Stripe is looking at the details for ${organizationName}. This usually takes a day or two.`,
      ]}
      preview={`Payouts for ${organizationName}: ${PAYOUTS[after]}.`}
      site={site}
    />,
  );
}
