import type { Language } from '@mela/contracts';

import type { EmailSite } from './components/layout.js';
import { translatorFor } from './i18n.js';
import { renderEmailIn, type RenderedEmail } from './render.js';
import { NoticeEmail } from './templates/notice-email.js';

/**
 * Emails about attendee reports: to the person who reported, in the language they reported in,
 * and to the team when it's urgent, in each reader's own (decisions 441 and 442). What someone
 * wrote is only ever text, so React escapes it, and it's never put in a subject.
 */

/** Short enough that a long message can't swamp the email, and the link has the rest. */
const QUOTE_MAX = 600;

function quoted(text: string): string {
  const trimmed = text.trim();

  return trimmed.length > QUOTE_MAX ? `${trimmed.slice(0, QUOTE_MAX).trimEnd()}…` : trimmed;
}

type RenderIssueReceivedEmailArgs = {
  site: EmailSite;
  language: Language;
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
  language,
  name,
  reference,
  kindLabel,
  summary,
  eventName: event,
  organiserName: organiser,
  isUrgent,
  url,
}: RenderIssueReceivedEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmailIn(
    language,
    t('reports.received.subject', { organiser }),
    <NoticeEmail
      action={{ label: t('reports.received.action'), url, showLink: true }}
      audience="buyer"
      callout={
        isUrgent
          ? {
              tone: 'danger',
              title: t('reports.received.dangerTitle'),
              body: t('reports.received.dangerBody'),
            }
          : undefined
      }
      details={[
        { label: t('reports.reference'), value: reference },
        { label: t('reports.about'), value: kindLabel },
        { label: t('reports.event'), value: event },
        { label: t('reports.youSaid'), value: quoted(summary) },
      ]}
      eyebrow={t('reports.eyebrow')}
      footer={t('reports.received.footer', { event, organiser })}
      heading={t('reports.received.heading', { organiser })}
      label={reference}
      paragraphs={[t('reports.received.body', { name, event }), t('reports.received.follow')]}
      preview={t('reports.received.preview', { reference, organiser })}
      site={site}
    />,
  );
}

export type IssueUpdateKind = 'REPLY' | 'RESOLVED' | 'CLOSED';

type RenderIssueUpdateEmailArgs = {
  site: EmailSite;
  language: Language;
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
  language,
  name,
  reference,
  eventName: event,
  organiserName: organiser,
  update,
  message,
  url,
}: RenderIssueUpdateEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmailIn(
    language,
    t(`reports.update.${update}.subject`, { organiser }),
    <NoticeEmail
      action={{
        label: update === 'CLOSED' ? t('reports.update.see') : t('reports.update.read'),
        url,
      }}
      audience="buyer"
      callout={message ? { tone: 'neutral', title: organiser, body: quoted(message) } : undefined}
      details={[
        { label: t('reports.reference'), value: reference },
        { label: t('reports.event'), value: event },
      ]}
      eyebrow={t('reports.eyebrow')}
      footer={t('reports.update.footer', { event, organiser })}
      heading={t(`reports.update.${update}.heading`)}
      label={reference}
      paragraphs={[
        t(`reports.update.${update}.lead`, { name, organiser }),
        t(`reports.update.${update}.next`),
      ]}
      preview={
        message
          ? quoted(message).slice(0, 120)
          : t(`reports.update.${update}.preview`, { organiser })
      }
      site={site}
    />,
  );
}

type RenderUrgentIssueEmailArgs = {
  site: EmailSite;
  language: Language;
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
  language,
  name,
  organizationName: organisation,
  reference,
  kindLabel: kind,
  summary,
  location,
  eventName: event,
  url,
}: RenderUrgentIssueEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmailIn(
    language,
    t('urgent.subject', { event }),
    <NoticeEmail
      action={{ label: t('urgent.action'), url }}
      audience="organiser"
      callout={{
        tone: 'danger',
        title: t('urgent.calloutTitle'),
        body: t('urgent.calloutBody'),
      }}
      details={[
        { label: t('urgent.reference'), value: reference },
        { label: t('urgent.about'), value: kind },
        { label: t('team.event'), value: event },
        { label: t('urgent.where'), value: location || t('urgent.notGiven') },
        { label: t('urgent.theySaid'), value: quoted(summary) },
      ]}
      eyebrow={t('urgent.eyebrow')}
      footer={t('urgent.footer', { organisation })}
      heading={t('urgent.heading')}
      label={reference}
      paragraphs={[t('urgent.body', { name, event })]}
      preview={t('urgent.preview', { kind, event, summary: quoted(summary).slice(0, 100) })}
      site={site}
    />,
  );
}
