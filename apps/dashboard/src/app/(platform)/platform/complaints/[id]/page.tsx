import { Alert, Paragraph } from '@heroui/react';
import { HOME_TIME_ZONE, formatDateTime } from '@mela/i18n';
import { STATUS_TONES, StatusChip } from '@mela/ui';
import type { Metadata } from 'next';

import {
  ComplaintActions,
  ComplaintReplyForm,
} from '../../../../../components/platform/complaint-actions';
import {
  COMPLAINT_CATEGORY_LABELS,
  COMPLAINT_STATUS_LABELS,
} from '../../../../../lib/labels/platform-labels';
import { getPlatformComplaint } from '../../../../../lib/server/platform';
import { getCurrentUser } from '../../../../../lib/server/session';
import { Fact } from '../../../../../shared/fact';
import { Panel } from '../../../../../shared/panel';
import { PageHeader } from '../../../../../shared/shell/page-header';
import { DetailTemplate } from '../../../../../shared/templates/detail-template';

export const metadata: Metadata = { title: 'Complaint · Platform · Mela' };

const LONDON = { timeZone: HOME_TIME_ZONE };
const LANGUAGE_NAMES: Record<string, string> = { en: 'English', ne: 'Nepali' };

export type PlatformComplaintPageProps = { params: Promise<{ id: string }> };

/** One complaint: what the buyer wrote, every reply, and what staff can do next (501). */
export default async function PlatformComplaintPage({ params }: PlatformComplaintPageProps) {
  const { id } = await params;
  const [complaint, me] = await Promise.all([getPlatformComplaint(id), getCurrentUser()]);
  const isResolved = complaint.status === 'RESOLVED';
  const languageName = LANGUAGE_NAMES[complaint.language] ?? complaint.language;
  const facts = [
    ['From', `${complaint.name} · ${complaint.email}`],
    ['Phone', complaint.phone || '—'],
    ['About', COMPLAINT_CATEGORY_LABELS[complaint.category]],
    ['Order', complaint.orderCode ?? '—'],
    ['Organiser', complaint.organizationName ?? '—'],
    ['Language', languageName],
    ['With', complaint.assigneeName ?? 'Nobody yet'],
    ['Answer by', formatDateTime(complaint.dueAt, LONDON)],
  ] as const;

  return (
    <DetailTemplate
      header={
        <>
          <PageHeader
            actions={
              <ComplaintActions
                id={complaint.id}
                isMine={complaint.assigneeId === me?.id}
                isResolved={isResolved}
                reference={complaint.reference}
              />
            }
            description={`Sent ${formatDateTime(complaint.createdAt, LONDON)}`}
            status={
              <StatusChip tone={STATUS_TONES.complaint[complaint.status]}>
                {COMPLAINT_STATUS_LABELS[complaint.status]}
              </StatusChip>
            }
            title={complaint.reference}
          />
          {complaint.isOverdue && (
            <Alert status="danger">
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>Overdue</Alert.Title>
                <Alert.Description>
                  We promised an answer by {formatDateTime(complaint.dueAt, LONDON)}.
                </Alert.Description>
              </Alert.Content>
            </Alert>
          )}
        </>
      }
      rail={
        <Panel title="Details">
          <dl className="flex flex-col gap-3">
            {facts.map(([term, value]) => (
              <Fact key={term} label={term}>
                {value}
              </Fact>
            ))}
          </dl>
        </Panel>
      }
    >
      <Panel title="What they wrote">
        <Paragraph className="whitespace-pre-line" size="sm">
          {complaint.message}
        </Paragraph>
      </Panel>

      <Panel description="Each was emailed to the buyer" title="Replies">
        {complaint.replies.length === 0 ? (
          <Paragraph className="text-muted" size="sm">
            No reply yet.
          </Paragraph>
        ) : (
          <ul className="flex flex-col divide-y divide-separator">
            {complaint.replies.map((reply) => (
              <li key={reply.id} className="flex flex-col gap-1 py-3 text-sm">
                <span className="text-xs text-muted">
                  {reply.authorName}, {formatDateTime(reply.createdAt, LONDON)}
                </span>
                <span className="whitespace-pre-line">{reply.body}</span>
              </li>
            ))}
          </ul>
        )}
        {!isResolved && <ComplaintReplyForm id={complaint.id} languageName={languageName} />}
      </Panel>
    </DetailTemplate>
  );
}
