import type { Language } from '@mela/contracts';

import type { EmailSite } from './components/layout.js';
import { translatorFor } from './i18n.js';
import { renderEmailIn, type RenderedEmail } from './render.js';
import { NoticeEmail } from './templates/notice-email.js';

/**
 * Emails about a buyer's complaint to Mela (decision 501), in the language they wrote it in. What
 * anyone wrote is only ever text, so React escapes it, and it's never put in a subject.
 */

const QUOTE_MAX = 600;

function quoted(text: string): string {
  const trimmed = text.trim();

  return trimmed.length > QUOTE_MAX ? `${trimmed.slice(0, QUOTE_MAX).trimEnd()}…` : trimmed;
}

type RenderComplaintReceivedEmailArgs = {
  site: EmailSite;
  language: Language;
  name: string;
  reference: string;
  /** The day it is due, already written for the reader. */
  dueDate: string;
  message: string;
};

export function renderComplaintReceivedEmail({
  site,
  language,
  name,
  reference,
  dueDate: date,
  message,
}: RenderComplaintReceivedEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmailIn(
    language,
    t('complaints.received.subject', { reference }),
    <NoticeEmail
      audience="buyer"
      details={[
        { label: t('complaints.reference'), value: reference },
        { label: t('complaints.answerBy'), value: date },
        { label: t('complaints.youSaid'), value: quoted(message) },
      ]}
      eyebrow={t('complaints.eyebrow')}
      footer={t('complaints.received.footer')}
      heading={t('complaints.received.heading')}
      label={reference}
      paragraphs={[t('complaints.received.body', { name, date }), t('complaints.received.follow')]}
      preview={t('complaints.received.preview', { reference, date })}
      site={site}
    />,
  );
}

type RenderComplaintReplyEmailArgs = {
  site: EmailSite;
  language: Language;
  name: string;
  reference: string;
  reply: string;
};

export function renderComplaintReplyEmail({
  site,
  language,
  name,
  reference,
  reply,
}: RenderComplaintReplyEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmailIn(
    language,
    t('complaints.reply.subject', { reference }),
    <NoticeEmail
      audience="buyer"
      callout={{ tone: 'neutral', title: t('complaints.reply.from'), body: quoted(reply) }}
      details={[{ label: t('complaints.reference'), value: reference }]}
      eyebrow={t('complaints.eyebrow')}
      footer={t('complaints.reply.footer')}
      heading={t('complaints.reply.heading')}
      label={reference}
      paragraphs={[t('complaints.reply.lead', { name }), t('complaints.reply.next')]}
      preview={quoted(reply).slice(0, 120)}
      site={site}
    />,
  );
}
