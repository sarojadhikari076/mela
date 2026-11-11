import type { Language } from '@mela/contracts';

import type { EmailSite } from './components/layout.js';
import { translatorFor, type EmailTranslator } from './i18n.js';
import { renderEmail, renderEmailIn, type RenderedEmail } from './render.js';
import { NoticeEmail } from './templates/notice-email.js';

/**
 * What Mela itself tells somebody when staff act on their organisation, their event or
 * their account. Doc 18's Phase 7, item 6.
 *
 * Three rules shape every one of these, and the third is why none is sent without a support
 * address:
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

/** Who is told, in the language they read the dashboard in (decision 442). */
type StaffNoticeArgs = Appeal & { site: EmailSite; language: Language; name: string };

/** Where to appeal, which ends every notice to the person staff acted on. */
function appeal(t: EmailTranslator, support: string) {
  return { footer: t('staff.footer', { support }), line: t('staff.appeal', { support }) };
}

type RenderOrganizationSuspendedEmailArgs = StaffNoticeArgs & {
  organizationName: string;
  reason: string;
};

export function renderOrganizationSuspendedEmail({
  site,
  language,
  name,
  organizationName: organisation,
  reason,
  supportEmail,
}: RenderOrganizationSuspendedEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);
  const { footer, line } = appeal(t, supportEmail);

  return renderEmailIn(
    language,
    t('staff.suspended.subject', { organisation }),
    <NoticeEmail
      audience="organiser"
      callout={{
        tone: 'danger',
        title: t('staff.suspended.calloutTitle'),
        body: t('staff.suspended.calloutBody'),
      }}
      details={[
        { label: t('team.organisation'), value: organisation },
        { label: t('staff.reason'), value: reason },
      ]}
      eyebrow={t('staff.suspended.eyebrow')}
      footer={footer}
      heading={t('staff.suspended.heading')}
      paragraphs={[t('staff.suspended.body', { name, organisation }), line]}
      preview={t('staff.suspended.preview', { organisation, reason })}
      site={site}
    />,
  );
}

type RenderEventTakenDownEmailArgs = StaffNoticeArgs & {
  organizationName: string;
  eventName: string;
  reason: string;
};

export function renderEventTakenDownEmail({
  site,
  language,
  name,
  organizationName: organisation,
  eventName: event,
  reason,
  supportEmail,
}: RenderEventTakenDownEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);
  const { footer, line } = appeal(t, supportEmail);

  return renderEmailIn(
    language,
    t('staff.takenDown.subject', { event }),
    <NoticeEmail
      audience="organiser"
      callout={{
        tone: 'danger',
        title: t('staff.takenDown.calloutTitle'),
        body: t('staff.takenDown.calloutBody'),
      }}
      details={[
        { label: t('team.event'), value: event },
        { label: t('team.organisation'), value: organisation },
        { label: t('staff.reason'), value: reason },
      ]}
      eyebrow={t('staff.takenDown.eyebrow')}
      footer={footer}
      heading={t('staff.takenDown.heading', { event })}
      paragraphs={[t('staff.takenDown.body', { name, event }), line]}
      preview={t('staff.takenDown.preview', { event, reason })}
      site={site}
    />,
  );
}

type RenderAccountDisabledEmailArgs = StaffNoticeArgs & { reason: string };

export function renderAccountDisabledEmail({
  site,
  language,
  name,
  reason,
  supportEmail,
}: RenderAccountDisabledEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);
  const { footer, line } = appeal(t, supportEmail);

  return renderEmailIn(
    language,
    t('staff.disabled.subject'),
    <NoticeEmail
      audience="organiser"
      callout={{
        tone: 'danger',
        title: t('staff.disabled.calloutTitle'),
        body: t('staff.disabled.calloutBody'),
      }}
      details={[{ label: t('staff.reason'), value: reason }]}
      eyebrow={t('security.eyebrow')}
      footer={footer}
      heading={t('staff.disabled.heading')}
      paragraphs={[t('staff.disabled.body', { name }), line]}
      preview={t('staff.disabled.preview', { reason })}
      site={site}
    />,
  );
}

type RenderTwoFactorResetEmailArgs = StaffNoticeArgs & { reason: string };

export function renderTwoFactorResetEmail({
  site,
  language,
  name,
  reason,
  supportEmail,
}: RenderTwoFactorResetEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmailIn(
    language,
    t('staff.twoFactorReset.subject'),
    <NoticeEmail
      audience="organiser"
      callout={{
        tone: 'warning',
        title: t('staff.twoFactorReset.calloutTitle'),
        body: t('staff.twoFactorReset.calloutBody'),
      }}
      details={[{ label: t('staff.reason'), value: reason }]}
      eyebrow={t('security.eyebrow')}
      footer={appeal(t, supportEmail).footer}
      heading={t('staff.twoFactorReset.heading')}
      paragraphs={[
        t('staff.twoFactorReset.body', { name }),
        t('staff.twoFactorReset.warn', { support: supportEmail }),
      ]}
      preview={t('staff.twoFactorReset.preview')}
      site={site}
    />,
  );
}

type RenderRefundByHandEmailArgs = {
  site: EmailSite;
  /** The provider with no refund call, such as eSewa. */
  providerName: string;
  amount: string;
  /** The provider's id for the payment, which its merchant portal finds it by. */
  transactionId: string;
  eventName: string;
  organiserName: string;
  checkoutId: string;
  reason: 'SOLD_OUT' | 'NOT_ISSUED';
};

/**
 * To Mela's support address: a buyer is owed money that only a person can send back, because the
 * provider has no refund call (decision 437). The buyer has already been told it is on its way.
 * Mela's staff read English, so this one stays in it.
 */
export function renderRefundByHandEmail({
  site,
  providerName,
  amount,
  transactionId,
  eventName,
  organiserName,
  checkoutId,
  reason,
}: RenderRefundByHandEmailArgs): Promise<RenderedEmail> {
  return renderEmail(
    `Refund ${amount} by hand in ${providerName}`,
    <NoticeEmail
      audience="organiser"
      callout={{
        tone: 'warning',
        title: 'The buyer has been told it is on its way',
        body: `${providerName} has no refund call, so nothing goes back until somebody sends it from ${providerName}'s merchant portal.`,
      }}
      details={[
        { label: 'Amount', value: amount },
        { label: `${providerName} transaction`, value: transactionId },
        { label: 'Event', value: eventName },
        { label: 'Organiser', value: organiserName },
        { label: 'Checkout', value: checkoutId },
      ]}
      eyebrow="Refund owed"
      footer="Sent to Mela's support address, because only Mela can send this money back."
      heading={`Send ${amount} back through ${providerName}`}
      paragraphs={[
        reason === 'SOLD_OUT'
          ? 'A buyer paid after their hold had ended, and the last of those tickets had gone by then, so no order was written.'
          : 'A buyer paid, but the payment could not become an order, so none was written.',
        `Find the transaction in ${providerName}'s merchant portal and refund all of it.`,
      ]}
      preview={`${providerName} transaction ${transactionId} is owed back in full.`}
      site={site}
    />,
  );
}
