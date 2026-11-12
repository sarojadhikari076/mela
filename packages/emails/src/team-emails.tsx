import { INVITATION_VALID_DAYS, type Language, type OrganizationRole } from '@mela/contracts';

import type { EmailSite } from './components/layout.js';
import { translatorFor } from './i18n.js';
import { renderEmailIn, type RenderedEmail } from './render.js';
import { NoticeEmail } from './templates/notice-email.js';

/**
 * Emails to the people who run an organisation, about their team, events and payouts, each in the
 * language its reader chose in the dashboard (decision 442).
 */

export type TeamRole = OrganizationRole;

type TeamEmailArgs = { site: EmailSite; language: Language; organizationName: string };

type RenderInvitationEmailArgs = TeamEmailArgs & {
  inviterName: string;
  role: TeamRole;
  url: string;
};

export function renderInvitationEmail({
  site,
  language,
  organizationName: organisation,
  inviterName: inviter,
  role,
  url,
}: RenderInvitationEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmailIn(
    language,
    t('team.invitation.subject', { organisation }),
    <NoticeEmail
      action={{ label: t('team.invitation.action'), url }}
      audience="organiser"
      details={[
        { label: t('team.organisation'), value: organisation },
        { label: t('team.invitation.invitedBy'), value: inviter },
        { label: t('team.invitation.yourRole'), value: t(`team.roles.${role}.label`) },
        { label: t('team.canDo'), value: t(`team.roles.${role}.can`) },
      ]}
      eyebrow={t('team.invitation.eyebrow')}
      footer={t('team.invitation.footer', { days: INVITATION_VALID_DAYS })}
      heading={t('team.invitation.heading', { organisation })}
      paragraphs={[
        t('team.invitation.body', {
          inviter,
          organisation,
          role: t(`team.roles.${role}.article`),
        }),
      ]}
      preview={t('team.invitation.preview', { inviter, organisation })}
      site={site}
    />,
  );
}

type RenderRoleChangedEmailArgs = TeamEmailArgs & {
  name: string;
  before: TeamRole;
  after: TeamRole;
  changedBy: string;
};

export function renderRoleChangedEmail({
  site,
  language,
  name,
  organizationName: organisation,
  before,
  after,
  changedBy: by,
}: RenderRoleChangedEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);
  const role = t(`team.roles.${after}.article`);

  return renderEmailIn(
    language,
    t('team.roleChanged.subject', { organisation, role: t(`team.roles.${after}.label`) }),
    <NoticeEmail
      action={{ label: t('team.openDashboard'), url: site.dashboardUrl }}
      audience="organiser"
      details={[
        { label: t('team.was'), value: t(`team.roles.${before}.label`) },
        { label: t('team.now'), value: t(`team.roles.${after}.label`) },
        { label: t('team.canDo'), value: t(`team.roles.${after}.can`) },
        { label: t('team.roleChanged.changedBy'), value: by },
      ]}
      eyebrow={organisation}
      footer={t('team.roleChanged.footer', { organisation })}
      heading={t('team.roleChanged.heading')}
      paragraphs={[t('team.roleChanged.body', { name, by, role, organisation })]}
      preview={t('team.roleChanged.preview', { by, role, organisation })}
      site={site}
    />,
  );
}

type RenderRemovedFromTeamEmailArgs = TeamEmailArgs & { name: string; removedBy: string };

export function renderRemovedFromTeamEmail({
  site,
  language,
  name,
  organizationName: organisation,
  removedBy: by,
}: RenderRemovedFromTeamEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);

  return renderEmailIn(
    language,
    t('team.removed.subject', { organisation }),
    <NoticeEmail
      audience="organiser"
      callout={{ tone: 'neutral', body: t('team.removed.calloutBody') }}
      eyebrow={organisation}
      footer={t('team.removed.footer', { organisation })}
      heading={t('team.removed.heading', { organisation })}
      paragraphs={[t('team.removed.body', { name, by, organisation })]}
      preview={t('team.removed.preview', { by, organisation })}
      site={site}
    />,
  );
}

type RenderPublishFailedEmailArgs = TeamEmailArgs & {
  name: string;
  eventName: string;
  scheduledFor: string;
  /** What was left to do, in words. */
  missing: string[];
  url: string;
};

export function renderPublishFailedEmail({
  site,
  language,
  name,
  organizationName: organisation,
  eventName: event,
  scheduledFor,
  missing,
  url,
}: RenderPublishFailedEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);
  // Each item is a sentence of its own; Nepali ends one with a danda.
  const stop = language === 'ne' ? '। ' : '. ';

  return renderEmailIn(
    language,
    t('team.publishFailed.subject', { event }),
    <NoticeEmail
      action={{ label: t('team.publishFailed.action'), url }}
      audience="organiser"
      callout={{
        tone: 'warning',
        title: t('team.publishFailed.calloutTitle'),
        body:
          missing.length > 0
            ? missing.join(stop) + stop.trim()
            : t('team.publishFailed.calloutEmpty'),
      }}
      details={[
        { label: t('team.event'), value: event },
        { label: t('team.publishFailed.wasDue'), value: scheduledFor },
        { label: t('team.now'), value: t('team.publishFailed.draft') },
      ]}
      eyebrow={t('team.publishFailed.eyebrow')}
      footer={t('team.publishFailed.footer', { organisation })}
      heading={t('team.publishFailed.heading', { event })}
      paragraphs={[t('team.publishFailed.body', { name, event }), t('team.publishFailed.next')]}
      preview={t('team.publishFailed.preview', { event })}
      site={site}
    />,
  );
}

type RenderRefundsOwedEmailArgs = TeamEmailArgs & {
  name: string;
  eventName: string;
  orders: number;
  /** Already formatted, such as £1,240.00. */
  amount: string;
  url: string;
};

export function renderRefundsOwedEmail({
  site,
  language,
  name,
  organizationName: organisation,
  eventName: event,
  orders,
  amount,
  url,
}: RenderRefundsOwedEmailArgs): Promise<RenderedEmail> {
  const t = translatorFor(language);
  const buyers = t('team.refundsOwed.buyers', { count: orders });

  return renderEmailIn(
    language,
    t('team.refundsOwed.subject', { event, amount }),
    <NoticeEmail
      action={{ label: t('team.refundsOwed.action'), url }}
      audience="organiser"
      callout={{
        tone: 'warning',
        title: t('team.refundsOwed.calloutTitle'),
        body: t('team.refundsOwed.calloutBody'),
      }}
      details={[
        { label: t('team.event'), value: event },
        // A figure on its own stays in Latin digits, as the dashboard writes it (decision 443).
        { label: t('team.refundsOwed.orders'), value: orders.toLocaleString('en-GB') },
        { label: t('team.refundsOwed.owed'), value: amount },
      ]}
      eyebrow={t('team.refundsOwed.eyebrow')}
      footer={t('team.refundsOwed.footer', { organisation })}
      heading={t('team.refundsOwed.heading', { buyers })}
      paragraphs={[
        t('team.refundsOwed.body', { name, event, buyers, amount }),
        t('team.refundsOwed.emailed'),
      ]}
      preview={t('team.refundsOwed.preview', { event, amount })}
      site={site}
    />,
  );
}

export {
  renderPayoutCheckEmail,
  renderPayoutUpdatedEmail,
  renderPayoutsChangedEmail,
  type PayoutState,
} from './payout-emails.js';
