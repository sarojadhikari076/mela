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
