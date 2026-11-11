import {
  renderAccountDisabledEmail,
  renderEventTakenDownEmail,
  renderOrganizationSuspendedEmail,
  renderTwoFactorResetEmail,
  type RenderedEmail,
} from '@mela/emails';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';

import { EnvService } from '#core/config/env.service.js';
import { EmailSender } from '#core/email/email-sender.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { firstName, UserDirectory, type UserSummary } from '../../identity/index.js';
import { OrganizationsService } from '../../organizations/index.js';
import {
  PLATFORM_NOTICE_TOPIC,
  platformNoticeSchema,
  type PlatformNotice,
} from '../infrastructure/platform-notices.js';

type Letter = RenderedEmail & { tag: string };

/**
 * Doc 18's Phase 7, item 6: telling somebody when Mela staff act on their organisation,
 * their event or their account. Without it the only sign is a banner in the dashboard, and for a
 * disabled account not even that — they simply cannot sign in.
 *
 * **Nothing is sent unless `SUPPORT_EMAIL` is set**, because each of these emails tells somebody
 * that something of theirs has stopped working, and a notice with nowhere to appeal is worse than
 * the banner. Without it the skip is logged once per notice, so it is visible rather than silent.
 *
 * Who hears it follows what the action is about. An organisation's suspension and an event's
 * takedown go to the people who answer for the organisation — its owner and admins — because the
 * organisation is what was acted on. Disabling an account and resetting two-step verification go
 * to that person alone, because nobody else's access changed.
 */
@Injectable()
export class PlatformNoticesHandler implements OnModuleInit {
  private readonly logger = new Logger(PlatformNoticesHandler.name);

  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly organizations: OrganizationsService,
    private readonly users: UserDirectory,
    private readonly email: EmailSender,
    private readonly env: EnvService,
  ) {}

  onModuleInit(): void {
    this.registry.on(PLATFORM_NOTICE_TOPIC, (payload) => this.send(payload));
  }

  async send(payload: unknown): Promise<void> {
    const notice = platformNoticeSchema.parse(payload);
    const supportEmail = this.env.get('SUPPORT_EMAIL');

    if (!supportEmail) {
      this.logger.log(
        `No SUPPORT_EMAIL, so nobody is told about ${notice.kind}. See doc 18, Phase 7 item 6.`,
      );

      return;
    }

    const recipients = await this.recipients(notice);

    for (const userId of recipients) {
      const user = (await this.users.findByIds([userId])).get(userId);

      if (!user) {
        continue;
      }

      const letter = await this.render(notice, user, supportEmail);

      await this.email.send({ to: user.email, ...letter });
    }
  }

  /** Who the action was about, which is not always who did the thing that caused it. */
  private recipients(notice: PlatformNotice): Promise<string[]> {
    switch (notice.kind) {
      case 'ORGANIZATION_SUSPENDED':
      case 'EVENT_TAKEN_DOWN':
        return this.organizations.listResponsible(notice.organizationId);
      case 'ACCOUNT_DISABLED':
      case 'TWO_FACTOR_RESET':
        return Promise.resolve([notice.userId]);
    }
  }

  /** One email per kind, tagged so Mailpit and Resend can find each. */
  private async render(
    notice: PlatformNotice,
    reader: UserSummary,
    supportEmail: string,
  ): Promise<Letter> {
    const site = this.email.site;
    const { reason } = notice;
    // In the language the reader chose in the dashboard (decision 442).
    const { language } = reader;
    const name = firstName(reader.name);

    switch (notice.kind) {
      case 'ORGANIZATION_SUSPENDED':
        return {
          tag: 'platform-organization-suspended',
          ...(await renderOrganizationSuspendedEmail({
            site,
            language,
            name,
            organizationName: notice.organizationName,
            reason,
            supportEmail,
          })),
        };
      case 'EVENT_TAKEN_DOWN':
        return {
          tag: 'platform-event-taken-down',
          ...(await renderEventTakenDownEmail({
            site,
            language,
            name,
            organizationName: notice.organizationName,
            eventName: notice.eventName,
            reason,
            supportEmail,
          })),
        };
      case 'ACCOUNT_DISABLED':
        return {
          tag: 'platform-account-disabled',
          ...(await renderAccountDisabledEmail({ site, language, name, reason, supportEmail })),
        };
      case 'TWO_FACTOR_RESET':
        return {
          tag: 'platform-two-factor-reset',
          ...(await renderTwoFactorResetEmail({ site, language, name, reason, supportEmail })),
        };
    }
  }
}
