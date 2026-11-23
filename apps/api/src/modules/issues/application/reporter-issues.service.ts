import {
  DEFAULT_LANGUAGE,
  ISSUE_KIND_LABELS,
  issueReferenceSchema,
  type ReportedIssue,
  type ReporterIssue,
  type ReporterMessageInput,
  type ReportIssue,
} from '@mela/contracts';
import { Injectable, Logger } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

import { EnvService } from '#core/config/env.service.js';
import { retryOnUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { OrdersRepository, verifyOrder } from '../../orders/index.js';
import { writeStaffPush, writeTeamNotice } from '../../organizations/index.js';
import { FeatureGate } from '../../platform-settings/index.js';
import { verifyIssue } from '../domain/issue-access.js';
import {
  IssueClosedError,
  IssueNotFoundError,
  IssueReportingClosedError,
} from '../domain/issue-errors.js';
import {
  isTakingReports,
  reporterCanReply,
  startingPriority,
  statusAfterReporterReply,
} from '../domain/issue-rules.js';
import { ISSUE_REPORTED_TOPIC } from '../domain/issue-topics.js';
import {
  type CreatedIssue,
  IssuesRepository,
  type NewMessage,
} from '../infrastructure/issues.repository.js';

/** A reference clashes about as often as a shuffled deck repeats, so a few tries is plenty. */
const REFERENCE_ATTEMPTS = 5;

/**
 * The reporter's side. Public, because people who lost something often hold no ticket, and their
 * private link is what proves a report is theirs. Doc 14, decisions 265 and 266.
 */
@Injectable()
export class ReporterIssuesService {
  private readonly logger = new Logger(ReporterIssuesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly issues: IssuesRepository,
    private readonly events: EventsService,
    private readonly orders: OrdersRepository,
    private readonly tenant: TenantContext,
    private readonly cls: ClsService,
    private readonly env: EnvService,
    private readonly live: LivePublisher,
    private readonly clock: Clock,
    private readonly features: FeatureGate,
  ) {}

  async report(
    slug: string,
    input: ReportIssue,
    orderToken: string | undefined,
  ): Promise<ReportedIssue> {
    const { id: eventId, organizationId } = await this.events.findPublicBySlug(slug);

    // Decision 498: with attendee reports off, a buyer is told so rather than writing to nobody.
    await this.features.assertOn(organizationId, 'attendeeReports');

    // A filled trap field is a bot. It's told the same as a person, and nothing is saved.
    if (input.website !== '') {
      this.logger.warn(`Dropped a report on ${slug} with the hidden field filled`);

      return { reference: 'IR-RECEIVED' };
    }

    return this.cls.run(async () => {
      this.tenant.enter(organizationId);

      const event = await this.events.find(eventId);

      if (!isTakingReports(event, this.clock.now())) {
        throw new IssueReportingClosedError();
      }

      const orderId = await this.provenOrder(input.orderCode, orderToken, eventId);
      const priority = startingPriority(input.kind);
      const issue = {
        organizationId,
        eventId,
        orderId,
        kind: input.kind,
        priority,
        source: orderId ? ('BUYER' as const) : ('PUBLIC' as const),
        summary: input.summary,
        details: input.details,
        item: input.item,
        location: input.location,
        happenedWhen: input.when,
        reporterName: input.name,
        reporterEmail: input.email,
        reporterPhone: input.phone,
        language: input.language ?? DEFAULT_LANGUAGE,
      };

      /**
       * The report, its receipt, its push and any urgent notice are one transaction, so a crash
       * can't leave a report nobody hears about.
       */
      const created = await this.withNewReference(async () =>
        this.prisma.$transaction(async (transaction) => {
          const row = await this.issues.create(transaction, issue, []);

          await writeOutboxEvent(transaction, ISSUE_REPORTED_TOPIC, { issueId: row.id });
          // The people who work issues hear of it on their phones, on its event (decision 1016).
          await writeStaffPush(transaction, {
            kind: 'NEW_ISSUE',
            organizationId,
            eventId,
            eventName: event.name,
            issueId: row.id,
            issueKind: input.kind,
          });

          if (priority === 'URGENT') {
            await writeTeamNotice(transaction, {
              kind: 'URGENT_ISSUE',
              organizationId,
              eventId,
              eventName: event.name,
              issueId: row.id,
              reference: row.reference,
              issueKind: input.kind,
              kindLabel: ISSUE_KIND_LABELS[input.kind],
              summary: input.summary,
              location: input.location,
            });
          }

          return row;
        }),
      );

      this.live.publish(organizationId, { topic: 'issues', eventId });

      return { reference: created.reference };
    });
  }

  async find(reference: string, token: string | undefined): Promise<ReporterIssue> {
    const issue = await this.proven(reference, token);

    return {
      reference: issue.reference,
      kind: issue.kind,
      status: issue.status,
      summary: issue.summary,
      details: issue.details,
      item: issue.item,
      location: issue.location,
      eventName: issue.event.name,
      eventSlug: issue.event.slug,
      organiserName: issue.event.organization.name,
      createdAt: issue.createdAt.toISOString(),
      canReply: reporterCanReply(issue.status),
      // Decision 269: notes, assignment and priority never reach the reporter.
      messages: issue.messages
        .filter(({ isInternal }) => !isInternal)
        .map(({ id, authorType, authorName, body, createdAt }) => ({
          id,
          authorType,
          authorName,
          body,
          createdAt: createdAt.toISOString(),
        })),
    };
  }

  async reply(
    reference: string,
    token: string | undefined,
    { body }: ReporterMessageInput,
  ): Promise<ReporterIssue> {
    const issue = await this.proven(reference, token);

    if (!reporterCanReply(issue.status)) {
      throw new IssueClosedError();
    }

    const status = statusAfterReporterReply(issue.status);
    const messages: NewMessage[] = [
      {
        authorType: 'REPORTER',
        authorId: null,
        authorName: issue.reporterName,
        body,
        isInternal: false,
      },
    ];

    if (status !== issue.status) {
      messages.push({
        authorType: 'SYSTEM',
        authorId: null,
        authorName: 'Mela',
        body: `${issue.reporterName} replied, so this opened again`,
        isInternal: false,
      });
    }

    await this.prisma.$transaction((transaction) =>
      this.issues.addReporterMessage(transaction, {
        id: issue.id,
        organizationId: issue.organizationId,
        eventId: issue.eventId,
        status,
        messages,
      }),
    );
    this.live.publish(issue.organizationId, { topic: 'issues', eventId: issue.eventId });

    return this.find(reference, token);
  }

  /** A taken reference is drawn again, which is the only reason a write of one is retried. */
  private async withNewReference(write: () => Promise<CreatedIssue>): Promise<CreatedIssue> {
    return retryOnUniqueViolation(REFERENCE_ATTEMPTS, write);
  }

  /** The same answer for a wrong reference and a wrong token, so neither can be guessed at. */
  private async proven(reference: string, token: string | undefined) {
    const parsed = issueReferenceSchema.safeParse(reference);
    const issue = parsed.success ? await this.issues.findByReference(parsed.data) : null;
    const secret = this.env.get('TICKET_SIGNING_SECRET');

    if (
      !issue ||
      issue.source === 'STAFF' ||
      !token ||
      !verifyIssue(issue.id, issue.linkVersion, token, secret)
    ) {
      throw new IssueNotFoundError();
    }

    return issue;
  }

  /** A report links to an order only when its token proves it, and only for the same event. */
  private async provenOrder(
    code: string | undefined,
    token: string | undefined,
    eventId: string,
  ): Promise<string | null> {
    if (!code || !token) {
      return null;
    }

    const order = await this.orders.findByCode(code);
    const secret = this.env.get('TICKET_SIGNING_SECRET');

    return order && order.eventId === eventId && verifyOrder(order.id, token, secret)
      ? order.id
      : null;
  }
}
