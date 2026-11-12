import type { Language } from '@mela/contracts';

import type { EmailSite } from './components/layout.js';
import { translatorFor } from './i18n.js';
import { renderEmailIn, type RenderedEmail } from './render.js';
import { NoticeEmail, type NoticeTone } from './templates/notice-email.js';

export type PayoutState =
  'NOT_CONNECTED' | 'IN_REVIEW' | 'ACTION_NEEDED' | 'ACTIVE' | 'DISCONNECTED';

type PayoutCopy = {
  /** Its words under `payouts`. */
  key: 'inReview' | 'active' | 'actionNeeded' | 'disconnected';
  tone: NoticeTone;
};

const IN_REVIEW: PayoutCopy = { key: 'inReview', tone: 'neutral' };

/** One entry per status the account can move to, so a new status can't be half worded. */
const PAYOUT_COPY: Record<PayoutState, PayoutCopy> = {
  ACTIVE: { key: 'active', tone: 'success' },
  ACTION_NEEDED: { key: 'actionNeeded', tone: 'warning' },
  DISCONNECTED: { key: 'disconnected', tone: 'danger' },
  IN_REVIEW,
  NOT_CONNECTED: IN_REVIEW,
};

type RenderPayoutsChangedEmailArgs = {
  site: EmailSite;
  language: Language;
  name: string;
  organizationName: string;
  before: PayoutState;
  after: PayoutState;
  /** Settings' Payouts tab, in this organisation. */
  url: string;
};

/** To the owner and finance, whenever Stripe moves the organisation's payout status. */
export function renderPayoutsChangedEmail({
  site,
  language,
  name,
  organizationName: organisation,
  before,
  after,
  url,
}: RenderPayoutsChangedEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);
  const { key, tone } = PAYOUT_COPY[after];
  const words = { name, organisation };
  // Only these two ask the owner to do something, under a title of their own.
  const asks = key === 'actionNeeded' || key === 'disconnected';

  return renderEmailIn(
    language,
    t(`payouts.${key}.subject`, words),
    <NoticeEmail
      action={{
        label: asks ? t(`payouts.${key}.action`) : t('payouts.open'),
        url,
      }}
      audience="organiser"
      callout={{
        tone,
        title: asks ? t(`payouts.${key}.calloutTitle`) : undefined,
        body: t(`payouts.${key}.calloutBody`),
      }}
      details={[
        { label: t('team.organisation'), value: organisation },
        { label: t('team.was'), value: t(`payouts.states.${before}`) },
        { label: t('team.now'), value: t(`payouts.states.${after}`) },
      ]}
      eyebrow={t('payouts.eyebrow')}
      footer={t('payouts.footer', { organisation })}
      heading={t(`payouts.${key}.heading`)}
      paragraphs={[t(`payouts.${key}.body`, words)]}
      preview={t('payouts.preview', { organisation, state: t(`payouts.states.${after}`) })}
      site={site}
    />,
  );
}

type RenderPayoutCheckEmailArgs = {
  site: EmailSite;
  language: Language;
  name: string;
  organizationName: string;
  decision: 'APPROVE' | 'REQUEST_CHANGES' | 'REJECT';
  /** What staff wrote. Shown as it was written, in whatever language they wrote it. */
  note: string;
  /** Settings' Payouts tab, in this organisation. */
  url: string;
};

const CHECK_TONES: Record<RenderPayoutCheckEmailArgs['decision'], NoticeTone> = {
  APPROVE: 'success',
  REQUEST_CHANGES: 'warning',
  REJECT: 'danger',
};

/** To the owner and finance, when Mela decides the organisation's identity check (decision 464). */
export function renderPayoutCheckEmail({
  site,
  language,
  name,
  organizationName: organisation,
  decision,
  note,
  url,
}: RenderPayoutCheckEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);
  const words = { name, organisation };
  const callout =
    decision === 'APPROVE'
      ? { tone: CHECK_TONES[decision], body: t('payoutCheck.APPROVE.calloutBody') }
      : {
          tone: CHECK_TONES[decision],
          title: t(`payoutCheck.${decision}.calloutTitle`),
          body: note,
        };

  return renderEmailIn(
    language,
    t(`payoutCheck.${decision}.subject`, words),
    <NoticeEmail
      action={{
        label:
          decision === 'REQUEST_CHANGES'
            ? t('payoutCheck.REQUEST_CHANGES.action')
            : t('payoutCheck.open'),
        url,
      }}
      audience="organiser"
      callout={callout}
      details={[{ label: t('team.organisation'), value: organisation }]}
      eyebrow={t('payoutCheck.eyebrow')}
      footer={t('payoutCheck.footer', { organisation })}
      heading={t(`payoutCheck.${decision}.heading`)}
      paragraphs={[t(`payoutCheck.${decision}.body`, words)]}
      preview={t('payoutCheck.preview', {
        organisation,
        state: t(`payoutCheck.states.${decision}`),
      })}
      site={site}
    />,
  );
}

type PayoutUpdatedStatus = 'REQUESTED' | 'APPROVED' | 'SENT' | 'PAID' | 'FAILED' | 'CANCELLED';

type RenderPayoutUpdatedEmailArgs = {
  site: EmailSite;
  language: Language;
  name: string;
  organizationName: string;
  status: PayoutUpdatedStatus;
  /** Written in the payout's currency already. */
  amount: string;
  /** The bank's reference once paid, or why it failed or was cancelled. */
  detail: string;
  /** The Payouts page, in this organisation. */
  url: string;
};

const PAYOUT_TONES: Record<PayoutUpdatedStatus, NoticeTone> = {
  REQUESTED: 'neutral',
  APPROVED: 'neutral',
  SENT: 'neutral',
  PAID: 'success',
  FAILED: 'danger',
  CANCELLED: 'warning',
};

/** To the owner and finance, as a payout to their bank moves on (decision 466). */
export function renderPayoutUpdatedEmail({
  site,
  language,
  name,
  organizationName: organisation,
  status,
  amount,
  detail,
  url,
}: RenderPayoutUpdatedEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);
  const state = t(`payoutUpdated.states.${status}`);
  const words = { name, organisation, amount, state };

  return renderEmailIn(
    language,
    t('payoutUpdated.subject', words),
    <NoticeEmail
      action={{ label: t('payoutUpdated.open'), url }}
      audience="organiser"
      callout={{ tone: PAYOUT_TONES[status], body: t(`payoutUpdated.body.${status}`, words) }}
      details={[
        { label: t('team.organisation'), value: organisation },
        { label: t('payoutUpdated.amountLabel'), value: amount },
        ...(detail === '' ? [] : [{ label: t('payoutUpdated.detailLabel'), value: detail }]),
      ]}
      eyebrow={t('payoutUpdated.eyebrow')}
      footer={t('payoutUpdated.footer', { organisation })}
      heading={t('payoutUpdated.heading', words)}
      paragraphs={[]}
      preview={t('payoutUpdated.preview', words)}
      site={site}
    />,
  );
}
