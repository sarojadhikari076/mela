import { DEFAULT_LANGUAGE } from '@mela/contracts';
import { renderInvitationEmail } from '@mela/emails';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';
import { EmailSender } from '#core/email/email-sender.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';
import { Clock } from '#core/time/clock.js';

import { UserDirectory } from '../../identity/index.js';
import { signInvitation } from '../domain/invitation-token.js';
import { INVITATION_SENT_TOPIC } from '../infrastructure/invitation-outbox.js';
import { InvitationsRepository } from '../infrastructure/invitations.repository.js';

const payloadSchema = z.object({ invitationId: z.uuid() });

/**
 * The link is rebuilt here, so it never sits in the outbox or in Redis. The fragment means a
 * browser never sends the token to any server, so it can't reach a log.
 */
@Injectable()
export class InvitationEmailHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly invitations: InvitationsRepository,
    private readonly users: UserDirectory,
    private readonly email: EmailSender,
    private readonly env: EnvService,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.registry.on(INVITATION_SENT_TOPIC, (payload) => this.handle(payload));
  }

  async handle(payload: unknown): Promise<void> {
    const { invitationId } = payloadSchema.parse(payload);
    const record = await this.invitations.find(invitationId);

    // Sent already, or withdrawn before the job ran. Either way, there's nothing to do.
    if (!record || record.status !== 'pending' || record.emailSentAt) {
      return;
    }

    const [inviters, invitee] = await Promise.all([
      this.users.findByIds([record.inviterId]),
      this.users.findByEmail(record.email),
    ]);
    const inviter = inviters.get(record.inviterId);
    const token = signInvitation(record.id, record.tokenNonce, this.env.get('BETTER_AUTH_SECRET'));

    await this.email.send({
      to: record.email,
      tag: 'invitation',
      ...(await renderInvitationEmail({
        site: this.email.site,
        // Theirs if they already have an account, else the inviter's, who knows them.
        language: invitee?.language ?? inviter?.language ?? DEFAULT_LANGUAGE,
        organizationName: record.organizationName,
        inviterName: inviter?.name ?? 'Someone',
        role: record.role,
        url: `${this.env.get('DASHBOARD_URL')}/invite#${token}`,
      })),
    });
    await this.invitations.markEmailed(record.id, record.tokenNonce, this.clock.now());
  }
}
