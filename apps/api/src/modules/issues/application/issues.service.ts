import { Injectable } from '@nestjs/common';
import {
  isEventScoped,
  ISSUE_PRIORITIES,
  type IssueCounts,
  type IssueDetail,
  type IssueList,
  type IssueMessageInput,
  type IssueSummary,
  isUuid,
  roleCan,
  rolesWith,
  type ListIssuesQuery,
  type LogIssue,
  type UpdateIssue,
} from '@ticketpulse/contracts';

import { AuditLog } from '#core/audit/audit-log.js';
import { isUniqueViolation } from '#core/database/prisma-errors.js';
import { PrismaService } from '#core/database/prisma.service.js';
import { toPage } from '#core/http/pagination.js';
import { LivePublisher } from '#core/live/live.publisher.js';
import { writeOutboxEvent } from '#core/outbox/outbox.js';
import { TenantContext } from '#core/tenancy/tenant-context.js';
import { Clock } from '#core/time/clock.js';

import { EventsService } from '../../events/index.js';
import { EventStaffRepository, OrganizationsService } from '../../organizations/index.js';
import {
  IssueAssigneeError,
  IssueEditConflictError,
  IssueLinkError,
  IssueNotFoundError,
  IssueTransitionError,
} from '../domain/issue-errors.js';
import { canLink, canMoveTo, statusAfterTeamReply, statusLine } from '../domain/issue-rules.js';
import { ISSUE_REPORTER_UPDATE_TOPIC } from '../domain/issue-topics.js';
import {
  type CreatedIssue,
  IssuesRepository,
  type IssueChange,
  type IssueRecord,
  type NewMessage,
} from '../infrastructure/issues.repository.js';

/** A reference clashes about as often as a shuffled deck repeats, so three tries is plenty. */
const REFERENCE_ATTEMPTS = 5;

const PRIORITY_NAMES: Record<(typeof ISSUE_PRIORITIES)[number], string> = {
  NORMAL: 'normal',
  URGENT: 'urgent',
};

type Row = Pick<
  IssueRecord,
  | 'id'
  | 'reference'
  | 'eventId'
  | 'kind'
  | 'status'
  | 'priority'
  | 'source'
  | 'summary'
  | 'item'
  | 'reporterName'
  | 'assigneeId'
  | 'assigneeName'
  | 'needsReply'
  | 'lastActivityAt'
  | 'createdAt'
> & { event: { name: string } };

function toSummary(row: Row): IssueSummary {
  return {
    id: row.id,
    reference: row.reference,
    eventId: row.eventId,
    eventName: row.event.name,
    kind: row.kind,
    status: row.status,
    priority: row.priority,
    source: row.source,
    summary: row.summary,
    item: row.item,
    reporterName: row.reporterName,
    assigneeId: row.assigneeId,
    assigneeName: row.assigneeName,
    needsReply: row.needsReply,
    lastActivityAt: row.lastActivityAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}

export function toDetail(record: IssueRecord): IssueDetail {
  return {
    ...toSummary(record),
    details: record.details,
    location: record.location,
    when: record.happenedWhen,
    reporterEmail: record.reporterEmail,
    reporterPhone: record.reporterPhone,
    orderId: record.orderId,
    orderCode: record.order?.code ?? null,
    related: record.related,
    resolvedAt: record.resolvedAt?.toISOString() ?? null,
    messages: record.messages.map(
      ({ id, authorType, authorName, body, isInternal, createdAt }) => ({
        id,
        authorType,
        authorName,
        body,
        isInternal,
        createdAt: createdAt.toISOString(),
      }),
    ),
    version: record.version,
  };
}

type LineArgs = { userId: string; name: string };

/** The organiser's side: the inbox, triage and replies. Doc 14, decisions 264 to 269. */
@Injectable()
export class IssuesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly issues: IssuesRepository,
    private readonly events: EventsService,
    private readonly organizations: OrganizationsService,
    private readonly eventStaff: EventStaffRepository,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly live: LivePublisher,
    private readonly clock: Clock,
  ) {}

  async list(query: ListIssuesQuery): Promise<IssueList> {
    if (query.eventId) {
      await this.events.find(query.eventId);
    }

    const { rows, total } = await this.issues.list(query);

    return toPage(rows.map(toSummary), total, query);
  }

  async counts(eventId: string | undefined): Promise<IssueCounts> {
    if (eventId) {
      await this.events.find(eventId);
    }

    return this.issues.counts(eventId);
  }

  async find(id: string): Promise<IssueDetail> {
    return toDetail(await this.record(id));
  }

  /** Who can be given this report: anyone who works issues, if they're on its event. */
  async assignees(id: string) {
    const { eventId } = await this.record(id);
    const team = await this.organizations.listTeam(rolesWith('write', 'Issue'));
    const onEvent = new Set(
      await Promise.all(
        team
          .filter(({ role }) => isEventScoped(role))
          .map(async ({ userId }) =>
            (await this.eventStaff.eventIdsFor(this.tenant.organizationId, userId)).includes(
              eventId,
            )
              ? userId
              : null,
          ),
      ),
    );

    return {
      items: team.filter(({ role, userId }) => !isEventScoped(role) || onEvent.has(userId)),
    };
  }

  /** Something the team logs itself, such as an item handed in. It has no reporter or link. */
  async log(eventId: string, input: LogIssue): Promise<IssueDetail> {
    await this.events.find(eventId);
    const { name, userId } = this.actor();
    const issue = {
      organizationId: this.tenant.organizationId,
      eventId,
      orderId: null,
      kind: input.kind,
      priority: 'NORMAL' as const,
      source: 'STAFF' as const,
      summary: input.summary,
      details: input.details,
      item: input.item,
      location: input.location,
      happenedWhen: '',
      reporterName: '',
      reporterEmail: '',
      reporterPhone: '',
    };
    const opening: NewMessage[] = [
      {
        authorType: 'SYSTEM',
        authorId: userId,
        authorName: name,
        body: `${name} logged this`,
        isInternal: true,
      },
    ];
    const created = await this.withNewReference(async () =>
      this.prisma.$transaction((transaction) => this.issues.create(transaction, issue, opening)),
    );

    this.live.publish(this.tenant.organizationId, { topic: 'issues', eventId });

    return this.find(created.id);
  }

  async update(id: string, ifMatch: number | null, input: UpdateIssue): Promise<IssueDetail> {
    const issue = await this.record(id);
    const actor = this.actor();
    const change: IssueChange = {};
    const messages: NewMessage[] = [];
    let reporterUpdate: 'RESOLVED' | 'CLOSED' | null = null;

    if (input.status !== undefined && input.status !== issue.status) {
      if (!canMoveTo(issue.status, input.status)) {
        throw new IssueTransitionError();
      }

      change.status = input.status;
      change.resolvedAt = input.status === 'RESOLVED' ? this.clock.now() : null;
      // Resolved or closed means nobody owes a reply any more.
      if (input.status === 'RESOLVED' || input.status === 'CLOSED') {
        change.needsReply = false;
      }

      messages.push(this.line(actor, statusLine(input.status, actor.name), false));

      if (issue.source !== 'STAFF' && (input.status === 'RESOLVED' || input.status === 'CLOSED')) {
        reporterUpdate = input.status;
      }
    }

    if (input.priority !== undefined && input.priority !== issue.priority) {
      change.priority = input.priority;
      messages.push(
        this.line(
          actor,
          `${actor.name} set the priority to ${PRIORITY_NAMES[input.priority]}`,
          true,
        ),
      );
    }

    if (input.assigneeId !== undefined && input.assigneeId !== issue.assigneeId) {
      const assignee = input.assigneeId
        ? await this.assignable(input.assigneeId, issue.eventId)
        : null;

      change.assigneeId = assignee?.userId ?? null;
      change.assigneeName = assignee?.name ?? '';
      messages.push(
        this.line(
          actor,
          assignee
            ? assignee.userId === actor.userId
              ? `${actor.name} took this`
              : `${actor.name} gave this to ${assignee.name}`
            : `${actor.name} unassigned this`,
          true,
        ),
      );
    }

    let link: string | null | undefined;

    if (input.relatedIssueId !== undefined && input.relatedIssueId !== issue.relatedIssueId) {
      const related = input.relatedIssueId
        ? await this.linkable(issue, input.relatedIssueId)
        : null;

      link = related?.id ?? null;
      messages.push(
        this.line(
          actor,
          related
            ? `${actor.name} linked this to ${related.reference}`
            : `${actor.name} removed the link to ${issue.related?.reference ?? 'another report'}`,
          true,
        ),
      );
    }

    if (messages.length === 0) {
      return toDetail(issue);
    }

    const written = await this.prisma.$transaction(async (transaction) => {
      const ids = await this.issues.change(transaction, {
        id,
        version: ifMatch,
        change,
        ...(link !== undefined && { link }),
        messages,
      });

      if (ids && reporterUpdate) {
        await writeOutboxEvent(transaction, ISSUE_REPORTER_UPDATE_TOPIC, {
          issueId: id,
          update: reporterUpdate,
          messageId: null,
        });
      }

      return ids !== null;
    });

    if (!written) {
      throw new IssueEditConflictError();
    }

    this.live.publish(this.tenant.organizationId, { topic: 'issues', eventId: issue.eventId });

    return this.find(id);
  }

  /** A reply to the reporter, or a note only the team sees. */
  async addMessage(id: string, input: IssueMessageInput): Promise<IssueDetail> {
    const issue = await this.record(id);
    const actor = this.actor();
    const isInternal = input.isInternal ?? false;

    // Nobody to reply to on something the team logged.
    if (!isInternal && issue.source === 'STAFF') {
      throw new IssueTransitionError('Something the team logged has nobody to reply to');
    }

    if (!isInternal && issue.status === 'CLOSED') {
      throw new IssueTransitionError('Reopen this report to reply to the reporter');
    }

    const status = isInternal ? issue.status : statusAfterTeamReply(issue.status);
    const messages: NewMessage[] = [
      {
        authorType: 'STAFF',
        authorId: actor.userId,
        authorName: actor.name,
        body: input.body,
        isInternal,
      },
    ];

    if (status !== issue.status) {
      messages.push(this.line(actor, statusLine(status, actor.name), false));
    }

    const written = await this.prisma.$transaction(async (transaction) => {
      const ids = await this.issues.change(transaction, {
        id,
        version: null,
        change: {
          ...(status !== issue.status && { status }),
          ...(!isInternal && { needsReply: false }),
        },
        messages,
      });

      if (ids && !isInternal) {
        await writeOutboxEvent(transaction, ISSUE_REPORTER_UPDATE_TOPIC, {
          issueId: id,
          update: 'REPLY',
          // The reply itself is the first message added, and the email quotes it.
          messageId: ids[0] ?? null,
        });
      }

      return ids !== null;
    });

    if (!written) {
      throw new IssueNotFoundError();
    }

    this.live.publish(this.tenant.organizationId, { topic: 'issues', eventId: issue.eventId });

    return this.find(id);
  }

  private async record(id: string): Promise<IssueRecord> {
    const issue = isUuid(id) ? await this.issues.find(id) : null;

    if (!issue) {
      throw new IssueNotFoundError();
    }

    return issue;
  }

  /** A taken reference is drawn again, which is the only reason a write of one is retried. */
  private async withNewReference(write: () => Promise<CreatedIssue>): Promise<CreatedIssue> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await write();
      } catch (error) {
        if (!isUniqueViolation(error) || attempt === REFERENCE_ATTEMPTS) {
          throw error;
        }
      }
    }
  }

  private actor() {
    return { userId: this.tenant.member.userId, name: this.audit.actorName };
  }

  private line(actor: LineArgs, body: string, isInternal: boolean): NewMessage {
    return {
      authorType: 'SYSTEM',
      authorId: actor.userId,
      authorName: actor.name,
      body,
      isInternal,
    };
  }

  private async assignable(userId: string, eventId: string) {
    const member = await this.organizations.findTeamMember(userId);
    const works =
      member &&
      roleCan(member.role, 'write', 'Issue') &&
      (!isEventScoped(member.role) ||
        (await this.eventStaff.eventIdsFor(this.tenant.organizationId, userId)).includes(eventId));

    if (!member || !works) {
      throw new IssueAssigneeError();
    }

    return member;
  }

  private async linkable(issue: IssueRecord, relatedId: string) {
    const related = await this.issues.find(relatedId);

    if (!related || related.eventId !== issue.eventId || !canLink(issue.kind, related.kind)) {
      throw new IssueLinkError();
    }

    return related;
  }
}
