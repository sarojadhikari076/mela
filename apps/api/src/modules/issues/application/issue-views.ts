import type { IssueDetail, IssueSummary } from '@mela/contracts';

import type { IssueRecord } from '../infrastructure/issues.repository.js';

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

export function toSummary(row: Row): IssueSummary {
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
