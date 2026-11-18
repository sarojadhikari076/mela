import { Paragraph } from '@heroui/react';
import { HOME_TIME_ZONE, formatDateTime } from '@mela/i18n';
import { STATUS_TONES, StatusChip } from '@mela/ui';
import type { Metadata, Route } from 'next';
import NextLink from 'next/link';

import { OrganizerCheckActions } from '../../../../../components/platform/organizer-check-actions';
import {
  CheckBankPanel,
  CheckDocumentsPanel,
} from '../../../../../components/platform/organizer-check-panels';
import { CHECK_STATUS_LABELS } from '../../../../../lib/labels/platform-labels';
import { getPlatformOrganizerCheck } from '../../../../../lib/server/platform-checks';
import { getCurrentUser } from '../../../../../lib/server/session';
import { Fact } from '../../../../../shared/fact';
import { Panel } from '../../../../../shared/panel';
import { PageHeader } from '../../../../../shared/shell/page-header';

export const metadata: Metadata = { title: 'Organiser check · Platform · Mela' };

const LONDON = { timeZone: HOME_TIME_ZONE };
const when = (value: string | null) => (value ? formatDateTime(value, LONDON) : '—');

export type PlatformCheckPageProps = { params: Promise<{ id: string }> };

/** One organiser's check: what they told Mela, their documents, and the decision (decision 464). */
export default async function PlatformCheckPage({ params }: PlatformCheckPageProps) {
  const { id } = await params;
  const [check, user] = await Promise.all([getPlatformOrganizerCheck(id), getCurrentUser()]);
  const isAdmin = user?.platformRole === 'ADMIN';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        actions={
          isAdmin && (
            <OrganizerCheckActions
              isWaiting={check.status === 'SUBMITTED'}
              organizationId={check.organization.id}
            />
          )
        }
        description={`Sent ${when(check.submittedAt)}${check.approvedAt ? ` · last approved ${when(check.approvedAt)}` : ''}`}
        title={check.legalName || check.organization.name}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          action={
            <StatusChip tone={STATUS_TONES.check[check.status]}>
              {CHECK_STATUS_LABELS[check.status]}
            </StatusChip>
          }
          title="Who they are"
        >
          <dl className="flex flex-col gap-4">
            <Fact layout="beside" label="Organisation">
              <NextLink
                className="font-medium hover:underline"
                href={`/platform/organizations/${check.organization.id}` as Route}
              >
                {check.organization.name}
              </NextLink>
            </Fact>
            <Fact layout="beside" label="Kind">
              {check.kind === 'COMPANY' ? 'Company' : 'Person'}
            </Fact>
            <Fact layout="beside" label="Legal name">
              {check.legalName}
            </Fact>
            <Fact layout="beside" label="PAN">
              <span className="tabular-nums">{check.panNumber}</span>
            </Fact>
            {check.kind === 'COMPANY' && (
              <Fact layout="beside" label="Registration">
                {check.registrationNumber}
              </Fact>
            )}
            <Fact layout="beside" label="Address">
              {check.address}
            </Fact>
            <Fact layout="beside" label="Mobile">
              {check.phone}
            </Fact>
          </dl>
        </Panel>

        <CheckBankPanel check={check} isAdmin={isAdmin} />
      </div>

      <CheckDocumentsPanel check={check} />

      {check.reviewNote && (
        <Panel title="Last note to the organiser">
          <Paragraph size="sm">{check.reviewNote}</Paragraph>
          <Paragraph className="text-muted" size="xs">
            {when(check.reviewedAt)}
          </Paragraph>
        </Panel>
      )}
    </div>
  );
}
