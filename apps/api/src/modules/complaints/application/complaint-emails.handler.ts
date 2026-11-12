import { languageOf } from '@mela/contracts';
import { renderComplaintReceivedEmail, renderComplaintReplyEmail } from '@mela/emails';
import { formatEventDay, HOME_TIME_ZONE, NEPAL_TIME_ZONE } from '@mela/i18n';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { EmailSender } from '#core/email/email-sender.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { firstName } from '../../identity/index.js';
import { COMPLAINT_RECEIVED_TOPIC, COMPLAINT_REPLIED_TOPIC } from '../domain/complaint-topics.js';
import { ComplaintsRepository } from '../infrastructure/complaints.repository.js';

const receivedSchema = z.object({ complaintId: z.uuid() });
const repliedSchema = z.object({ complaintId: z.uuid(), replyId: z.uuid() });

/**
 * Emails the buyer about their complaint, in the language they wrote it in (decision 501).
 * Delivery is at least once, so a repeat sends the same email, which says nothing new.
 */
@Injectable()
export class ComplaintEmailsHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly complaints: ComplaintsRepository,
    private readonly email: EmailSender,
  ) {}

  onModuleInit(): void {
    this.registry.on(COMPLAINT_RECEIVED_TOPIC, (payload) => this.received(payload));
    this.registry.on(COMPLAINT_REPLIED_TOPIC, (payload) => this.replied(payload));
  }

  async received(payload: unknown): Promise<void> {
    const complaint = await this.complaints.find(receivedSchema.parse(payload).complaintId);

    if (!complaint) {
      return;
    }

    const language = languageOf(complaint.language);

    await this.email.send({
      to: complaint.email,
      tag: 'complaint-received',
      ...(await renderComplaintReceivedEmail({
        site: this.email.site,
        language,
        name: firstName(complaint.name),
        reference: complaint.reference,
        // In Nepali, Nepal's own calendar beside it, as every Nepali date Mela writes (439).
        dueDate: formatEventDay(complaint.dueAt, {
          timeZone: language === 'ne' ? NEPAL_TIME_ZONE : HOME_TIME_ZONE,
          language,
        }),
        message: complaint.message,
      })),
    });
  }

  async replied(payload: unknown): Promise<void> {
    const { complaintId, replyId } = repliedSchema.parse(payload);
    const complaint = await this.complaints.find(complaintId);
    const reply = complaint?.replies.find(({ id }) => id === replyId);

    if (!complaint || !reply) {
      return;
    }

    await this.email.send({
      to: complaint.email,
      tag: 'complaint-reply',
      ...(await renderComplaintReplyEmail({
        site: this.email.site,
        language: languageOf(complaint.language),
        name: firstName(complaint.name),
        reference: complaint.reference,
        reply: reply.body,
      })),
    });
  }
}
