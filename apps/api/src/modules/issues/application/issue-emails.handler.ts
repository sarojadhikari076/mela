import { languageOf } from '@mela/contracts';
import { renderIssueReceivedEmail, renderIssueUpdateEmail, translatorFor } from '@mela/emails';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';

import { EnvService } from '#core/config/env.service.js';
import { EmailSender } from '#core/email/email-sender.js';
import { DomainEventRegistry } from '#core/outbox/domain-event-registry.js';

import { firstName } from '../../identity/index.js';
import { signIssue } from '../domain/issue-access.js';
import { ISSUE_REPORTED_TOPIC, ISSUE_REPORTER_UPDATE_TOPIC } from '../domain/issue-topics.js';
import { IssuesRepository } from '../infrastructure/issues.repository.js';

const reportedSchema = z.object({ issueId: z.uuid() });
const updateSchema = z.object({
  issueId: z.uuid(),
  update: z.enum(['REPLY', 'RESOLVED', 'CLOSED']),
  messageId: z.uuid().nullable(),
});

type LinkArgs = { id: string; reference: string; linkVersion: number };

/**
 * Emails the reporter. The link is signed again each time, so no email needs a stored secret.
 * Delivery is at least once, so a repeat sends the same email, which says nothing new.
 */
@Injectable()
export class IssueEmailsHandler implements OnModuleInit {
  constructor(
    private readonly registry: DomainEventRegistry,
    private readonly issues: IssuesRepository,
    private readonly email: EmailSender,
    private readonly env: EnvService,
  ) {}

  onModuleInit(): void {
    this.registry.on(ISSUE_REPORTED_TOPIC, (payload) => this.reported(payload));
    this.registry.on(ISSUE_REPORTER_UPDATE_TOPIC, (payload) => this.updated(payload));
  }

  async reported(payload: unknown): Promise<void> {
    const { issueId } = reportedSchema.parse(payload);
    const issue = await this.issues.findForEmail(issueId);

    if (!issue?.reporterEmail) {
      return;
    }

    const language = languageOf(issue.language);

    await this.email.send({
      to: issue.reporterEmail,
      tag: 'issue-received',
      ...(await renderIssueReceivedEmail({
        site: this.email.site,
        language,
        name: firstName(issue.reporterName),
        reference: issue.reference,
        kindLabel: translatorFor(language)(`reports.kinds.${issue.kind}`),
        summary: issue.summary,
        eventName: issue.event.name,
        organiserName: issue.event.organization.name,
        isUrgent: issue.priority === 'URGENT',
        url: this.link(issue),
      })),
    });
  }

  async updated(payload: unknown): Promise<void> {
    const { issueId, update, messageId } = updateSchema.parse(payload);
    const issue = await this.issues.findForEmail(issueId);

    if (!issue?.reporterEmail) {
      return;
    }

    const message = messageId
      ? issue.messages.find(({ id, isInternal }) => id === messageId && !isInternal)
      : undefined;

    await this.email.send({
      to: issue.reporterEmail,
      tag: update === 'REPLY' ? 'issue-reply' : 'issue-status',
      ...(await renderIssueUpdateEmail({
        site: this.email.site,
        language: languageOf(issue.language),
        name: firstName(issue.reporterName),
        reference: issue.reference,
        eventName: issue.event.name,
        organiserName: issue.event.organization.name,
        update,
        message: message?.body ?? null,
        url: this.link(issue),
      })),
    });
  }

  private link(issue: LinkArgs): string {
    const token = signIssue(issue.id, issue.linkVersion, this.env.get('TICKET_SIGNING_SECRET'));

    return `${this.email.site.webUrl}/issues/${issue.reference}#${token}`;
  }
}
