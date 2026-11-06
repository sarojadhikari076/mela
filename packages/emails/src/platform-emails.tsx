import type { EmailSite } from './components/layout.js';
import { renderEmail, type RenderedEmail } from './render.js';
import { NoticeEmail } from './templates/notice-email.js';

/**
 * What TicketPulse itself tells somebody when staff act on their organisation, their event or
 * their account. Doc 18's Phase 7, item 6.
 *
 * Three rules shape every one of these, and they are why the item waited for a support address
 * rather than being written sooner:
 *
 * 1. **Say what happened in the subject.** Somebody whose account stopped working is already
 *    confused; the inbox is where they should stop being confused.
 * 2. **Give the reason staff typed.** It is already in the platform log and in the dashboard
 *    banner, so withholding it in the email only makes the email useless.
 * 3. **Name somewhere to appeal.** A notice with no reply address is a dead end, which is worse
 *    than no notice. The sender supplies it, and refuses to send without one.
 */

type Appeal = {
  /** The support address. Nothing here renders without one. */
  supportEmail: string;
};

type RenderOrganizationSuspendedEmailArgs = Appeal & {
  site: EmailSite;
  name: string;
  organizationName: string;
  reason: string;
};

export function renderOrganizationSuspendedEmail({
  site,
  name,
  organizationName,
  reason,
  supportEmail,
}: RenderOrganizationSuspendedEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    `${organizationName} is suspended on TicketPulse`,
    <NoticeEmail
      audience="organiser"
      callout={{
        tone: 'danger',
        title: 'Selling has stopped',
        body: 'Your event pages are offline and no new orders can be taken. Tickets already bought still work, and the money already taken is unaffected.',
      }}
      details={[
        { label: 'Organisation', value: organizationName },
        { label: 'Reason', value: reason },
      ]}
      eyebrow="Your organisation"
      footer={`Reply to this email or write to ${supportEmail} and a person will read it.`}
      heading="We've suspended your organisation"
      paragraphs={[
        `Hi ${name}, TicketPulse has suspended ${organizationName}. You can still sign in and see your orders and your attendees, but nothing can be sold while the suspension is in place.`,
        `If you think this is wrong, tell us at ${supportEmail} and we'll look again.`,
      ]}
      preview={`${organizationName} has been suspended: ${reason}`}
      site={site}
    />,
  );
}

type RenderEventTakenDownEmailArgs = Appeal & {
  site: EmailSite;
  name: string;
  organizationName: string;
  eventName: string;
  reason: string;
};

export function renderEventTakenDownEmail({
  site,
  name,
  organizationName,
  eventName,
  reason,
  supportEmail,
}: RenderEventTakenDownEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    `${eventName} has been taken down`,
    <NoticeEmail
      audience="organiser"
      callout={{
        tone: 'danger',
        title: 'This event is offline',
        body: 'Its page is gone and no new orders can be taken for it. Your other events are unaffected, and tickets already bought still work.',
      }}
      details={[
        { label: 'Event', value: eventName },
        { label: 'Organisation', value: organizationName },
        { label: 'Reason', value: reason },
      ]}
      eyebrow="Your event"
      footer={`Reply to this email or write to ${supportEmail} and a person will read it.`}
      heading={`We've taken ${eventName} down`}
      paragraphs={[
        `Hi ${name}, TicketPulse has taken ${eventName} down. Buyers can no longer find it or buy from it.`,
        `If you think this is wrong, tell us at ${supportEmail} and we'll look again.`,
      ]}
      preview={`${eventName} has been taken down: ${reason}`}
      site={site}
    />,
  );
}

type RenderAccountDisabledEmailArgs = Appeal & {
  site: EmailSite;
  name: string;
  reason: string;
};

export function renderAccountDisabledEmail({
  site,
  name,
  reason,
  supportEmail,
}: RenderAccountDisabledEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    'Your TicketPulse account has been disabled',
    <NoticeEmail
      audience="organiser"
      callout={{
        tone: 'danger',
        title: 'You can no longer sign in',
        body: 'Any organisations you belong to carry on without you, and anything you bought as a ticket buyer is unaffected.',
      }}
      details={[{ label: 'Reason', value: reason }]}
      eyebrow="Account security"
      footer={`Reply to this email or write to ${supportEmail} and a person will read it.`}
      heading="We've disabled your account"
      paragraphs={[
        `Hi ${name}, TicketPulse has disabled your account and signed you out everywhere.`,
        `If you think this is wrong, tell us at ${supportEmail} and we'll look again.`,
      ]}
      preview={`Your account has been disabled: ${reason}`}
      site={site}
    />,
  );
}

type RenderTwoFactorResetEmailArgs = Appeal & {
  site: EmailSite;
  name: string;
  reason: string;
};

export function renderTwoFactorResetEmail({
  site,
  name,
  reason,
  supportEmail,
}: RenderTwoFactorResetEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    'Two-step verification was turned off on your account',
    <NoticeEmail
      audience="organiser"
      callout={{
        tone: 'warning',
        title: 'Set it up again when you sign in',
        body: 'Owners, admins and finance have to use two-step verification, so you will be asked to set it up on your next sign-in.',
      }}
      details={[{ label: 'Reason', value: reason }]}
      eyebrow="Account security"
      footer={`Reply to this email or write to ${supportEmail} and a person will read it.`}
      heading="Two-step verification was reset"
      paragraphs={[
        `Hi ${name}, TicketPulse support turned off two-step verification on your account, and your old backup codes no longer work.`,
        `If this wasn't you asking, tell us at ${supportEmail} straight away.`,
      ]}
      preview="Two-step verification was turned off on your account."
      site={site}
    />,
  );
}
