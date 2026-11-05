import { Injectable, type OnModuleInit } from '@nestjs/common';
import { switchLink, type OrganizationRole } from '@ticketpulse/contracts';
import {
  renderPayoutsChangedEmail,
  renderPublishFailedEmail,
  renderRefundsOwedEmail,
  renderRemovedFromTeamEmail,
  renderRoleChangedEmail,
  renderUrgentIssueEmail,
  type RenderedEmail,
} from '@ticketpulse/emails';
import { formatDateTime, formatMoney } from '@ticketpulse/i18n';

import { EmailSender } from '../../../core/email/email-sender.js';
import { DomainEventRegistry } from '../../../core/outbox/domain-event-registry.js';
import { firstName, UserDirectory } from '../../identity/index.js';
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

/** Who hears about each notice: the people who can act on it. */
const RECIPIENTS: Record<TeamNotice['kind'], readonly OrganizationRole[]> = {
  PUBLISH_FAILED: ['owner', 'admin', 'event_manager'],
  PAYOUTS_CHANGED: ['owner', 'finance'],
  // Decision 199: the roles that can move money, because only they can press Refund everyone.
  REFUNDS_OWED: ['owner', 'admin', 'finance'],
  // Decision 268: the people who run events, because safety can't wait for the inbox.
  URGENT_ISSUE: ['owner', 'admin', 'event_manager'],
};

/**
 * Emails the team about things that happened while nobody was looking, and tells a person when
 * their own place on a team changes. Nothing here is marketing, so there are no preferences yet.
 */
@Injectable()
export class TeamNoticesHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly organizations: OrganizationsRepository,
    private readonly users: UserDirectory,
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
    const members = (await this.organizations.listMembers(notice.organizationId)).filter(
      ({ role }) => roles.includes(role),
    );
    const users = await this.users.findByIds(members.map(({ userId }) => userId));

    for (const user of users.values()) {
      await this.email.send({
        to: user.email,
        ...(await this.render(notice, firstName(user.name), organization.name)),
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
    name: string,
    organizationName: string,
  ): Promise<RenderedEmail & { tag: string }> {
    const site = this.email.site;

    switch (notice.kind) {
      case 'URGENT_ISSUE':
        return {
          tag: 'issue-urgent',
          ...(await renderUrgentIssueEmail({
            site,
            name,
            organizationName,
            reference: notice.reference,
            kindLabel: notice.kindLabel,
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
            site,
            name,
            organizationName,
            eventName: notice.eventName,
            scheduledFor: formatDateTime(notice.scheduledFor, { timeZone: notice.timezone }),
            missing: notice.missing,
            url: this.link(notice, `/events/${notice.eventId}`),
          })),
        };
      case 'REFUNDS_OWED':
        return {
          tag: 'refunds-owed',
          ...(await renderRefundsOwedEmail({
            site,
            name,
            organizationName,
            eventName: notice.eventName,
            orders: notice.orders,
            amount: formatMoney({ amountMinor: notice.amountMinor, currency: notice.currency }),
            url: this.link(notice, `/events/${notice.eventSlug}`),
          })),
        };
      case 'PAYOUTS_CHANGED':
        return {
          tag: 'payouts-changed',
          ...(await renderPayoutsChangedEmail({
            site,
            name,
            organizationName,
            before: notice.before,
            after: notice.after,
            url: this.link(notice, '/settings?tab=payouts'),
          })),
        };
    }
  }

  async roleChanged(payload: unknown): Promise<void> {
    const { organizationId, userId, before, after, actorName } =
      memberRoleChangedSchema.parse(payload);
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
      tag: 'role-changed',
      ...(await renderRoleChangedEmail({
        site: this.email.site,
        name: firstName(user.name),
        organizationName: organization.name,
        before,
        after,
        changedBy: actorName,
      })),
    });
  }

  async removed(payload: unknown): Promise<void> {
    const { organizationId, userId, actorName } = memberRemovedSchema.parse(payload);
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
      tag: 'removed-from-team',
      ...(await renderRemovedFromTeamEmail({
        site: this.email.site,
        name: firstName(user.name),
        organizationName: organization.name,
        removedBy: actorName,
      })),
    });
  }
}
