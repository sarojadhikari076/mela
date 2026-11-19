import {
  EVENT_READINESS_CHECKS,
  NOTIFICATION_RECIPIENTS,
  switchLink,
  type EventReadinessCheck,
  type OrganizationRole,
} from '@mela/contracts';
import {
  renderPayoutCheckEmail,
  renderPayoutUpdatedEmail,
  renderPayoutsChangedEmail,
  renderPublishFailedEmail,
  renderRefundsOwedEmail,
  renderRemovedFromTeamEmail,
  renderRoleChangedEmail,
  renderUrgentIssueEmail,
  translatorFor,
  type RenderedEmail,
} from '@mela/emails';
import { formatDateTimeIn, formatMoney } from '@mela/i18n';
import { Injectable, type OnModuleInit } from '@nestjs/common';

import { EmailSender } from '#core/email/email-sender.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import {
  firstName,
  PersonalPreferences,
  UserDirectory,
  type UserSummary,
} from '../../identity/index.js';
import { switchFor } from '../domain/notice-switches.js';
import { MembersRepository } from '../infrastructure/members.repository.js';
import { OrganizationsRepository } from '../infrastructure/organizations.repository.js';
import {
  MEMBER_REMOVED_TOPIC,
  MEMBER_ROLE_CHANGED_TOPIC,
  memberRemovedSchema,
  memberRoleChangedSchema,
  TEAM_NOTICE_TOPIC,
  teamNoticeSchema,
  type TeamNotice,
} from '../infrastructure/team-notices.js';

/** What every email to one member about their place on a team says about them. */
type MemberLetterArgs = {
  site: EmailSender['site'];
  language: UserSummary['language'];
  name: string;
  organizationName: string;
};

/** A step of the publish checklist, as notices since decision 442 name them. */
function isReadinessCheck(item: string): item is EventReadinessCheck {
  return EVENT_READINESS_CHECKS.some((check) => check === item);
}

/** Who hears about each notice: the people who can act on it. */
const RECIPIENTS: Record<TeamNotice['kind'], readonly OrganizationRole[]> = {
  PUBLISH_FAILED: NOTIFICATION_RECIPIENTS.PUBLISH_FAILED,
  PAYOUTS_CHANGED: ['owner', 'finance'],
  PAYOUT_CHECK_DECIDED: ['owner', 'finance'],
  PAYOUT_UPDATED: ['owner', 'finance'],
  // Decisions 199 and 268, kept with the switches that can stop them (decision 846).
  REFUNDS_OWED: NOTIFICATION_RECIPIENTS.REFUNDS_OWED,
  URGENT_ISSUE: NOTIFICATION_RECIPIENTS.URGENT_ISSUE,
};

/**
 * Emails the team about things that happened while nobody was looking, and tells a person when
 * their own place on a team changes. Nothing here is marketing; each person can still switch off
 * the notices Account › Notifications lists (decision 846), and the rest always go.
 */
@Injectable()
export class TeamNoticesHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly organizations: OrganizationsRepository,
    private readonly members: MembersRepository,
    private readonly users: UserDirectory,
    private readonly preferences: PersonalPreferences,
    private readonly email: EmailSender,
  ) {}

  onModuleInit(): void {
    this.registry.on(TEAM_NOTICE_TOPIC, (payload) => this.notice(payload));
    this.registry.on(MEMBER_ROLE_CHANGED_TOPIC, (payload) => this.roleChanged(payload));
    this.registry.on(MEMBER_REMOVED_TOPIC, (payload) => this.removed(payload));
  }

  async notice(payload: unknown): Promise<void> {
    const notice = teamNoticeSchema.parse(payload);
    const organization = await this.organizations.findById(notice.organizationId);

    if (!organization) {
      return;
    }

    const roles = RECIPIENTS[notice.kind];
    const members = (await this.members.listMembers(notice.organizationId)).filter(({ role }) =>
      roles.includes(role),
    );
    const switchKind = switchFor(notice);
    const ids = members.map(({ userId }) => userId);
    const switchedOff = switchKind
      ? await this.preferences.switchedOff(ids, switchKind)
      : new Set<string>();
    const users = await this.users.findByIds(ids.filter((id) => !switchedOff.has(id)));

    for (const user of users.values()) {
      await this.email.send({
        to: user.email,
        ...(await this.render(notice, user, organization.name)),
      });
    }
  }

  /** Opens in the notice's organisation, so someone on two teams doesn't land on Not found. */
  private link({ organizationId }: TeamNotice, path: string): string {
    return switchLink(this.email.site.dashboardUrl, organizationId, path);
  }

  /** One email per kind, tagged so Mailpit and Resend can find each. */
  private async render(
    notice: TeamNotice,
    reader: UserSummary,
    organizationName: string,
  ): Promise<RenderedEmail & { tag: string }> {
    const { language } = reader;
    const t = translatorFor(language);
    // What every one of these emails starts from: where, in whose words, and to whom.
    const to = { site: this.email.site, language, name: firstName(reader.name), organizationName };

    switch (notice.kind) {
      case 'URGENT_ISSUE':
        return {
          tag: 'issue-urgent',
          ...(await renderUrgentIssueEmail({
            ...to,
            reference: notice.reference,
            kindLabel: notice.issueKind ? t(`reports.kinds.${notice.issueKind}`) : notice.kindLabel,
            summary: notice.summary,
            location: notice.location,
            eventName: notice.eventName,
            url: this.link(notice, `/issues?issue=${notice.issueId}`),
          })),
        };
      case 'PUBLISH_FAILED':
        return {
          tag: 'publish-failed',
          ...(await renderPublishFailedEmail({
            ...to,
            eventName: notice.eventName,
            scheduledFor: formatDateTimeIn(notice.scheduledFor, {
              timeZone: notice.timezone,
              language,
            }),
            // Checks by name since decision 442, and older notices' English as it was written.
            missing: notice.missing.map((item) =>
              isReadinessCheck(item) ? t(`team.readiness.${item}`) : item,
            ),
            url: this.link(notice, `/events/${notice.eventId}`),
          })),
        };
      case 'REFUNDS_OWED':
        return {
          tag: 'refunds-owed',
          ...(await renderRefundsOwedEmail({
            ...to,
            eventName: notice.eventName,
            orders: notice.orders,
            amount: formatMoney({ amountMinor: notice.amountMinor, currency: notice.currency }),
            url: this.link(notice, `/events/${notice.eventSlug}`),
          })),
        };
      case 'PAYOUT_CHECK_DECIDED':
        return {
          tag: 'payout-check',
          ...(await renderPayoutCheckEmail({
            ...to,
            decision: notice.decision,
            note: notice.note,
            url: this.link(notice, '/settings/payments'),
          })),
        };
      case 'PAYOUT_UPDATED':
        return {
          tag: 'payout-updated',
          ...(await renderPayoutUpdatedEmail({
            ...to,
            status: notice.status,
            amount: formatMoney({ amountMinor: notice.amountMinor, currency: notice.currency }),
            detail: notice.detail,
            url: this.link(notice, '/payouts'),
          })),
        };
      case 'PAYOUTS_CHANGED':
        return {
          tag: 'payouts-changed',
          ...(await renderPayoutsChangedEmail({
            ...to,
            before: notice.before,
            after: notice.after,
            url: this.link(notice, '/settings/payments'),
          })),
        };
    }
  }

  async roleChanged(payload: unknown): Promise<void> {
    const { organizationId, userId, before, after, actorName } =
      memberRoleChangedSchema.parse(payload);

    await this.tellMember(organizationId, userId, 'role-changed', (member) =>
      renderRoleChangedEmail({ ...member, before, after, changedBy: actorName }),
    );
  }

  async removed(payload: unknown): Promise<void> {
    const { organizationId, userId, actorName } = memberRemovedSchema.parse(payload);

    await this.tellMember(organizationId, userId, 'removed-from-team', (member) =>
      renderRemovedFromTeamEmail({ ...member, removedBy: actorName }),
    );
  }

  /** One member's email about their place on a team, in their language, if both still exist. */
  private async tellMember(
    organizationId: string,
    userId: string,
    tag: string,
    render: (member: MemberLetterArgs) => Promise<RenderedEmail>,
  ): Promise<void> {
    const [organization, users] = await Promise.all([
      this.organizations.findById(organizationId),
      this.users.findByIds([userId]),
    ]);
    const user = users.get(userId);

    if (!organization || !user) {
      return;
    }

    await this.email.send({
      to: user.email,
      tag,
      ...(await render({
        site: this.email.site,
        language: user.language,
        name: firstName(user.name),
        organizationName: organization.name,
      })),
    });
  }
}
