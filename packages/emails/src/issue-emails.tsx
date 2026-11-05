import type { EmailSite } from './components/layout.js';
import { renderEmail, type RenderedEmail } from './render.js';
import { NoticeEmail } from './templates/notice-email.js';

/**
 * Emails about attendee reports: to the person who reported, and to the team when it's urgent.
 * What someone wrote is only ever text, so React escapes it, and it's never put in a subject.
 */

/** Short enough that a long message can't swamp the email, and the link has the rest. */
const QUOTE_MAX = 600;

function quoted(text: string): string {
  const trimmed = text.trim();

  return trimmed.length > QUOTE_MAX ? `${trimmed.slice(0, QUOTE_MAX).trimEnd()}…` : trimmed;
}

type RenderIssueReceivedEmailArgs = {
  site: EmailSite;
  name: string;
  reference: string;
  kindLabel: string;
  summary: string;
  eventName: string;
  organiserName: string;
  isUrgent: boolean;
  url: string;
};

export function renderIssueReceivedEmail({
  site,
  name,
  reference,
  kindLabel,
  summary,
  eventName,
  organiserName,
  isUrgent,
  url,
}: RenderIssueReceivedEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    `We’ve passed your report to ${organiserName}`,
    <NoticeEmail
      action={{ label: 'Follow your report', url, showLink: true }}
      audience="buyer"
      callout={
        isUrgent
          ? {
              tone: 'danger',
              title: 'If anyone is in danger',
              body: 'Call 999 now, or tell a steward or security on site. Reports aren’t watched around the clock.',
            }
          : undefined
      }
      details={[
        { label: 'Reference', value: reference },
        { label: 'About', value: kindLabel },
        { label: 'Event', value: eventName },
        { label: 'You said', value: quoted(summary) },
      ]}
      eyebrow="Your report"
      footer={`You reported something at ${eventName}. ${organiserName} runs the event and will reply through the link above.`}
      heading={`${organiserName} has your report`}
      label={reference}
      paragraphs={[
        `Hi ${name}, thanks for telling us. Your report has gone to the team running ${eventName}.`,
        'Follow it through the link below. You’ll see their replies, and can add anything you remember. We’ll email you when they reply.',
      ]}
      preview={`Reference ${reference}. ${organiserName} will reply through your private link.`}
      site={site}
    />,
  );
}

export type IssueUpdateKind = 'REPLY' | 'RESOLVED' | 'CLOSED';

const UPDATE: Record<IssueUpdateKind, { subject: string; heading: string; lead: string }> = {
  REPLY: {
    subject: 'replied to your report',
    heading: 'There’s a reply to your report',
    lead: 'replied to your report',
  },
  RESOLVED: {
    subject: 'resolved your report',
    heading: 'Your report is resolved',
    lead: 'marked your report as resolved',
  },
  CLOSED: {
    subject: 'closed your report',
    heading: 'Your report is closed',
    lead: 'closed your report',
  },
};

type RenderIssueUpdateEmailArgs = {
  site: EmailSite;
  name: string;
  reference: string;
  eventName: string;
  organiserName: string;
  update: IssueUpdateKind;
  /** The team's reply, if they wrote one. */
  message: string | null;
  url: string;
};

export function renderIssueUpdateEmail({
  site,
  name,
  reference,
  eventName,
  organiserName,
  update,
  message,
  url,
}: RenderIssueUpdateEmailArgs): Promise<RenderedEmail> {
  const { subject, heading, lead } = UPDATE[update];

  return renderEmail(
    `${organiserName} ${subject}`,
    <NoticeEmail
      action={{ label: update === 'CLOSED' ? 'See your report' : 'Read and reply', url }}
      audience="buyer"
      callout={
        message ? { tone: 'neutral', title: organiserName, body: quoted(message) } : undefined
      }
      details={[
        { label: 'Reference', value: reference },
        { label: 'Event', value: eventName },
      ]}
      eyebrow="Your report"
      footer={`You reported something at ${eventName}. Replies come from ${organiserName}, who runs the event.`}
      heading={heading}
      label={reference}
      paragraphs={[
        `Hi ${name}, ${organiserName} ${lead}.`,
        update === 'RESOLVED'
          ? 'If there’s still a problem, reply through the link and it opens again.'
          : update === 'CLOSED'
            ? 'They’ve closed it, so it can’t take replies. If something new happens, report it from the event page.'
            : 'Reply through the link if there’s more to say.',
      ]}
      preview={message ? quoted(message).slice(0, 120) : `${organiserName} ${lead}.`}
      site={site}
    />,
  );
}

type RenderUrgentIssueEmailArgs = {
  site: EmailSite;
  name: string;
  organizationName: string;
  reference: string;
  kindLabel: string;
  summary: string;
  location: string;
  eventName: string;
  url: string;
};

export function renderUrgentIssueEmail({
  site,
  name,
  organizationName,
  reference,
  kindLabel,
  summary,
  location,
  eventName,
  url,
}: RenderUrgentIssueEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    `Urgent report at ${eventName}`,
    <NoticeEmail
      action={{ label: 'Open the report', url }}
      audience="organiser"
      callout={{
        tone: 'danger',
        title: 'Reported as a safety concern',
        body: 'Check it now. If someone may be in danger, tell security or the emergency services on site.',
      }}
      details={[
        { label: 'Reference', value: reference },
        { label: 'About', value: kindLabel },
        { label: 'Event', value: eventName },
        { label: 'Where', value: location || 'Not given' },
        { label: 'They said', value: quoted(summary) },
      ]}
      eyebrow="Urgent report"
      footer={`Sent to the people who manage events at ${organizationName}, because a report was marked as a safety concern.`}
      heading={`Someone reported a safety concern`}
      label={reference}
      paragraphs={[`Hi ${name}, a safety concern was just reported at ${eventName}.`]}
      preview={`${kindLabel} at ${eventName}: ${quoted(summary).slice(0, 100)}`}
      site={site}
    />,
  );
}
